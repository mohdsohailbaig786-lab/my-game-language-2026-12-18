// Pointer helpers for the game canvas and the on-screen pad: where a touch lands, and which
// finger counts. Plain Node checks; no real phone or browser was used.
import { test, assert } from './harness.js';
import { canvasPoint, PointerTracker, mountControls } from '../web/controls.js';

test('canvasPoint: a point on the canvas maps to canvas pixels, leaving out the border', () => {
  // Canvas on screen at left 100, top 50, with a 2 px border; inside the border it is 160 x 200.
  const box = { left: 100, top: 50, borderLeft: 2, borderTop: 2, clientWidth: 160, clientHeight: 200 };
  const size = { width: 320, height: 400 };
  assert.deepEqual(canvasPoint(102, 52, box, size), { x: 0, y: 0 }, 'top-left inside the border');
  assert.deepEqual(canvasPoint(182, 152, box, size), { x: 160, y: 200 }, 'centre of the drawing');
  assert.deepEqual(canvasPoint(262, 252, box, size), { x: 320, y: 400 }, 'bottom-right corner');
});

test('canvasPoint: with no border or inner size given, it uses the box size', () => {
  const p = canvasPoint(160, 200, { left: 0, top: 0, width: 320, height: 400 }, { width: 320, height: 400 });
  assert.deepEqual(p, { x: 160, y: 200 });
});

test('PointerTracker: the first finger counts, a second one is ignored until the first lifts', () => {
  const t = new PointerTracker();
  assert.equal(t.start(1, 10, 20), true);
  assert.equal(t.start(2, 99, 99), false, 'second finger does not take over');
  assert.equal(t.move(2, 50, 50), false, 'moves from the second finger are ignored');
  assert.equal(t.move(1, 30, 40), true);
  assert.deepEqual([t.x, t.y, t.down], [30, 40, true]);
  assert.equal(t.end(2), false, 'lifting the second finger changes nothing');
  assert.equal(t.down, true);
  assert.equal(t.end(1), true);
  assert.equal(t.down, false);
  assert.equal(t.start(2, 5, 6), true, 'the next finger can start now');
});

test('PointerTracker: a mouse move with no button down does not count, and reset forgets the finger', () => {
  const t = new PointerTracker();
  assert.equal(t.move(1, 5, 5), false, 'a move while up is not a drag');
  t.start(3, 1, 1);
  t.reset();
  assert.equal(t.down, false);
  assert.equal(t.move(3, 9, 9), false, 'after reset the old finger does nothing');
});

// A button stand-in that can (or cannot) take pointer capture.
function docWith(capture) {
  const doc = {
    createElement() {
      const el = {
        textContent: '', style: {}, attrs: {}, listeners: {}, captured: [],
        setAttribute(k, v) { this.attrs[k] = v; },
        addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); },
      };
      if (capture === 'ok') el.setPointerCapture = (id) => el.captured.push(id);
      if (capture === 'throws') el.setPointerCapture = () => { throw new Error('refused'); };
      return el;
    },
  };
  return doc;
}

test('pad buttons take pointer capture when the browser has it, and never fail without it', () => {
  const pressed = [];
  const handlers = { press: (k) => pressed.push(k), release() {}, togglePause() {}, toggleMute() {} };
  const root = { appendChild(c) { this.last = c; return c; } };
  for (const mode of ['none', 'ok', 'throws']) {
    const controls = mountControls(docWith(mode), root, handlers);
    const left = controls.buttonFor('ArrowLeft');
    const down = left.listeners.pointerdown[0];
    assert.doesNotThrow(() => down({ pointerId: 7, preventDefault() {} }), mode);
    assert.ok(pressed.includes('ArrowLeft'), `${mode}: the key still presses`);
    if (mode === 'ok') assert.deepEqual(left.captured, [7]);
  }
});
