// Runs the exported page's own script in node:vm with a stub DOM, window and animation frames.
// This checks the page wiring (keys, focus pause, hooks, audio gate, error screen). It does NOT
// prove the page works in a real browser, on a phone, or with real sound or frame rates.
import { test, assert } from './harness.js';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSingleFile, RUNTIME_FILES } from '../src/exporter.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

function loadModules() {
  const files = {};
  for (const name of RUNTIME_FILES) {
    const dir = name === 'controls.js' ? join(ROOT, 'web') : join(ROOT, 'src');
    files[name] = readFileSync(join(dir, name), 'utf8');
  }
  return files;
}

// Anything with event listeners.
class Target {
  constructor() { this.listeners = new Map(); }
  addEventListener(type, fn) { this.listeners.set(type, [...(this.listeners.get(type) || []), fn]); }
  removeEventListener(type, fn) { this.listeners.set(type, (this.listeners.get(type) || []).filter((f) => f !== fn)); }
  dispatch(type, fields = {}) {
    const ev = { ...fields, prevented: false, preventDefault() { ev.prevented = true; } };
    for (const fn of this.listeners.get(type) || []) fn(ev);
    return ev;
  }
}

class Element extends Target {
  constructor(tag) {
    super();
    this.tag = tag;
    this.id = '';
    this.textContent = '';
    this.children = [];
    this.removed = false;
    this.width = 320;
    this.height = 400;
    this.buttons = 0;
    this.style = {};
    this.classList = { add() {}, remove() {}, toggle() {} };
  }
  appendChild(child) { this.children.push(child); return child; }
  remove() { this.removed = true; }
  setAttribute() {}
  getAttribute() { return null; }
  getBoundingClientRect() { return { left: 0, top: 0, width: 320, height: 400 }; }
  getContext() {
    // A drawing stand-in: every call does nothing and returns something harmless.
    return new Proxy({}, {
      get(t, k) {
        if (k in t) return t[k];
        return (() => ({ width: 0 }));
      },
      set(t, k, v) { t[k] = v; return true; },
    });
  }
}

class Doc extends Target {
  constructor(els) { super(); this.hidden = false; this.els = els; }
  getElementById(id) { return this.els[id] || null; }
  createElement(tag) { return new Element(tag); }
}

// Builds the page for a Mirza source and runs its script. opts: { hooks, broken, audio }.
function openPage(src, opts = {}) {
  const html = buildSingleFile({ src, dialect: 'en', title: 'Test', moduleFiles: loadModules(), portal: 'generic' });
  const script = html.match(/<script>\n([\s\S]*)\n<\/script>/)[1];
  const els = {};
  for (const id of ['screen', 'pad', 'status', 'msg', 'out', 'boot']) els[id] = new Element(id === 'screen' ? 'canvas' : 'div');
  els.screen.id = 'screen';
  const doc = new Doc(els);
  const win = new Target();
  if (opts.broken) {
    Object.defineProperty(win, 'localStorage', { get() { throw new Error('storage blocked'); } });
  }
  if (opts.hooks) win.MirzaHooks = opts.hooks;
  const made = { count: 0 };
  if (opts.audio) {
    win.AudioContext = class {
      constructor() { made.count += 1; this.currentTime = 0; this.destination = {}; }
      resume() {}
      createOscillator() { return { frequency: {}, type: '', connect() {}, start() {}, stop() {} }; }
      createGain() { return { gain: { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} }; }
    };
  }
  let pending = null;
  let now = 0;
  const sandbox = {
    window: win,
    document: doc,
    setTimeout: globalThis.setTimeout,
    clearTimeout: globalThis.clearTimeout,
    requestAnimationFrame: (fn) => { pending = fn; return 1; },
    cancelAnimationFrame: () => { pending = null; },
  };
  vm.createContext(sandbox);
  vm.runInContext(script, sandbox, { filename: 'page-script' });
  return {
    els, doc, win, made,
    frame(steps = 1) {
      for (let i = 0; i < steps; i += 1) {
        const fn = pending;
        pending = null;
        now += 20; // more than one 60 Hz step per frame
        if (fn) fn(now);
      }
    },
    buttonText(label) { return els.pad.children.some((c) => c.textContent === label); },
  };
}

const OVER = 'when key "Enter" {\n  reportGameOver(7)\n}\nevery frame {\n  clear("#000")\n}\n';
const BAD = 'when key "Enter" {\n  reportGameOver("ten")\n}\nevery frame {\n  clear("#000")\n}\n';
const NOISY = 'every frame {\n  sound("coin")\n  clear("#000")\n}\n';

test('page: the page boots, removes the loading line, and runs with blocked storage', () => {
  const p = openPage(OVER, { broken: true });
  p.frame(3);
  assert.equal(p.els.boot.removed, true, 'loading line is removed');
  assert.equal(p.els.msg.textContent, '', 'no error shown');
});

test('page: game keys and page keys are taken over, other keys are left alone', () => {
  const p = openPage(OVER);
  for (const key of ['ArrowLeft', 'ArrowUp', 'ArrowDown', 'ArrowRight', 'Enter', 'PageDown', 'Home']) {
    assert.equal(p.win.dispatch('keydown', { key }).prevented, true, `${key} must not scroll or jump`);
  }
  assert.equal(p.win.dispatch('keydown', { key: ' ' }).prevented, true, 'space must not scroll');
  assert.equal(p.win.dispatch('keydown', { key: 'a' }).prevented, false);
});

test('page: scrolling, right-click menu and touch drag are switched off', () => {
  const p = openPage(OVER);
  assert.equal(p.win.dispatch('wheel', {}).prevented, true);
  assert.equal(p.doc.dispatch('touchmove', {}).prevented, true);
  assert.equal(p.doc.dispatch('contextmenu', {}).prevented, true);
});

test('page: leaving the page pauses the game, and coming back resumes it', () => {
  const log = [];
  const p = openPage(OVER, { hooks: { gameplayStart: () => log.push('start'), gameplayStop: () => log.push('stop'), gameOver: (s) => log.push(['over', s]) } });
  assert.deepEqual(log, ['start']);
  p.win.dispatch('blur');
  assert.ok(p.buttonText('Resume'), 'the pause button shows Resume while away');
  assert.ok(p.els.status.textContent.includes('Page se bahar'));
  p.win.dispatch('keydown', { key: 'Enter' });
  p.frame(3);
  assert.deepEqual(log, ['start', 'stop'], 'the game is stopped, and no score comes while paused');
  p.win.dispatch('focus');
  assert.deepEqual(log, ['start', 'stop', 'start']);
  assert.equal(p.els.status.textContent, '');
  p.win.dispatch('keydown', { key: 'Enter' });
  p.win.dispatch('keyup', { key: 'Enter' });
  p.frame(2);
  assert.deepEqual(log.slice(3), [['over', 7]], 'after resume the game reports the score');
});

test('page: a game over goes to the page hook with the score', () => {
  const seen = [];
  const p = openPage(OVER, { hooks: { gameOver: (s) => seen.push(s) } });
  p.win.dispatch('keydown', { key: 'Enter' });
  p.frame(2);
  assert.deepEqual(seen, [7]);
});

test('page: with no hooks set, a game over changes nothing and the page keeps running', () => {
  const p = openPage(OVER);
  p.win.dispatch('keydown', { key: 'Enter' });
  p.frame(2);
  assert.equal(p.els.msg.textContent, '', 'no error from the missing hook');
});

test('page: sound waits for the first tap, then the audio context is made', () => {
  const p = openPage(NOISY, { audio: true });
  p.frame(3);
  assert.equal(p.made.count, 0, 'no audio before any tap');
  p.win.dispatch('pointerdown', { clientX: 1, clientY: 1 });
  assert.equal(p.made.count, 1, 'the first tap makes the audio context');
  p.frame(2);
  assert.equal(p.made.count, 1, 'it is made only once');
});

test('page: a Mirza error shows the friendly text and stops the game', () => {
  const p = openPage(BAD);
  p.win.dispatch('keydown', { key: 'Enter' });
  p.frame(2);
  assert.ok(p.els.msg.textContent.length > 0, 'an error line is shown');
  assert.ok(/reportGameOver/.test(p.els.msg.textContent), 'the error names the builtin');
  assert.ok(!/at |\.js|\/tmp|node:/.test(p.els.msg.textContent), 'no stack or file names reach the player');
});

const TOUCH_X = 'when touch {\n  print(pointerX())\n}\nevery frame {\n  clear("#000")\n}\n';
const HOLD_LEFT = 'every frame {\n  if keyDown("ArrowLeft") {\n    print("left")\n  }\n}\n';
const linesWith = (p, word) => p.els.out.textContent.split('\n').filter((l) => l === word).length;

test('page: a touch on the picture lands where the finger is, with the canvas border left out', () => {
  const p = openPage(TOUCH_X);
  p.els.screen.clientLeft = 2; // a 2 px border around the picture
  p.els.screen.clientTop = 2;
  p.els.screen.dispatch('pointerdown', { clientX: 202, clientY: 102, pointerId: 1 });
  p.frame(3);
  assert.equal(p.els.out.textContent.split('\n').includes('200'), true, 'the touch is at x 200, not 202');
});

test('page: a key still held when the page is left is let go, so it does not stay stuck', () => {
  const p = openPage(HOLD_LEFT);
  p.win.dispatch('keydown', { key: 'ArrowLeft' });
  p.frame(3);
  const held = linesWith(p, 'left');
  assert.ok(held > 0, 'the held key counts while the page is open');
  p.win.dispatch('blur');
  p.win.dispatch('focus');
  p.frame(3);
  assert.equal(linesWith(p, 'left'), held, 'after coming back, the key is no longer held');
});

test('page: a tap on the picture resumes a game paused because the page was left', () => {
  const p = openPage(OVER);
  p.win.dispatch('blur');
  assert.ok(p.buttonText('Resume'), 'paused while away');
  p.els.screen.dispatch('pointerdown', { clientX: 10, clientY: 10, pointerId: 2 });
  assert.ok(p.buttonText('Pause'), 'the tap resumed the game');
  assert.equal(p.els.status.textContent, '');
});

test('page: a tap while paused by the player does not resume the game', () => {
  const p = openPage(OVER);
  p.els.pad.children.find((c) => c.textContent === 'Pause').dispatch('click', {});
  assert.ok(p.buttonText('Resume'), 'paused by the player');
  p.els.screen.dispatch('pointerdown', { clientX: 10, clientY: 10, pointerId: 3 });
  assert.ok(p.buttonText('Resume'), 'a tap on the picture does not undo the player pause');
});
