// Browser helpers for portal pages (src/portal.js), tested with plain Node stand-ins.
import { test, assert } from './harness.js';
import {
  safeStorage, memoryStorage, createHooks, createAudioGate, watchFocus, errorScreenText, AD_MAX_MS,
} from '../src/portal.js';
import { MgError } from '../src/errors.js';

// A minimal event target: enough for addEventListener, removeEventListener and dispatch.
function fakeTarget() {
  const map = new Map();
  return {
    addEventListener(type, fn) { map.set(type, [...(map.get(type) || []), fn]); },
    removeEventListener(type, fn) { map.set(type, (map.get(type) || []).filter((f) => f !== fn)); },
    fire(type) { for (const fn of map.get(type) || []) fn({}); },
    count(type) { return (map.get(type) || []).length; },
  };
}

test('storage: a blocked localStorage falls back to memory and still works', () => {
  const win = { get localStorage() { throw new Error('blocked by the browser'); } };
  const store = safeStorage(win);
  assert.equal(store.kind, 'memory');
  store.setItem('mirza-best', 7);
  assert.equal(store.getItem('mirza-best'), '7');
  assert.equal(store.getItem('missing'), null);
});

test('storage: when a write fails the value is kept in memory', () => {
  const data = new Map();
  const ls = {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem(k, v) { if (k !== '__mirza_probe__' && k !== 'full') data.set(k, String(v)); if (k === 'full') throw new Error('full'); },
    removeItem: (k) => data.delete(k),
  };
  const store = safeStorage({ localStorage: ls });
  assert.equal(store.kind, 'local');
  store.setItem('full', 3);
  assert.equal(store.getItem('full'), '3', 'the value still reads back');
});

test('storage: memoryStorage stores and removes values', () => {
  const m = memoryStorage();
  m.setItem('a', 1);
  assert.equal(m.getItem('a'), '1');
  m.removeItem('a');
  assert.equal(m.getItem('a'), null);
});

test('hooks: with no page hooks every call does nothing and the ad break ends at once', () => {
  const hooks = createHooks(null);
  hooks.gameplayStart();
  hooks.gameplayStop();
  hooks.gameOver(10);
  let ended = 0;
  hooks.adBreak(() => { ended += 1; });
  assert.equal(ended, 1, 'no hook means no wait');
});

test('hooks: page functions get the events, and a throwing hook does not stop the game', () => {
  const seen = [];
  const source = {
    gameplayStart: () => seen.push('start'),
    gameplayStop: () => { throw new Error('oops'); },
    gameOver: (score) => seen.push(['over', score]),
    notAHook: () => seen.push('never'),
  };
  const hooks = createHooks(source);
  hooks.gameplayStart();
  assert.doesNotThrow(() => hooks.gameplayStop());
  hooks.gameOver(42);
  assert.deepEqual(seen, ['start', ['over', 42]]);
});

test('hooks: an ad break waits for the page to call done, and only once', () => {
  const scheduled = [];
  const hooks = createHooks({ adBreak: (finish) => { finish(); finish(); } }, (fn, ms) => scheduled.push([fn, ms]));
  let ended = 0;
  hooks.adBreak(() => { ended += 1; });
  assert.equal(ended, 1, 'done runs once even if called twice');
  assert.equal(scheduled.length, 1);
  assert.equal(scheduled[0][1], AD_MAX_MS, 'a time limit is set so a silent page cannot freeze the game');
});

test('hooks: an ad break the page never finishes is ended by the time limit', () => {
  let limit = null;
  const hooks = createHooks({ adBreak: () => {} }, (fn) => { limit = fn; });
  let ended = 0;
  hooks.adBreak(() => { ended += 1; });
  assert.equal(ended, 0);
  limit();
  assert.equal(ended, 1);
});

test('audio: the gate refuses to make a context until the first tap, then makes one', () => {
  let made = 0;
  let resumed = 0;
  class Ctx {
    constructor() { made += 1; }
    resume() { resumed += 1; }
  }
  const gate = createAudioGate(Ctx);
  assert.throws(() => new gate.Ctor(), /tap/);
  assert.equal(made, 0, 'nothing is made before a tap');
  gate.unlock();
  assert.equal(gate.unlocked, true);
  assert.equal(made, 1, 'the context is made inside the tap');
  assert.equal(resumed, 1);
  const again = new gate.Ctor();
  assert.ok(again instanceof Ctx);
  assert.equal(made, 1, 'one context is reused');
  gate.unlock();
  assert.equal(resumed, 1, 'unlock runs once');
});

test('audio: with no audio support the gate stays closed without an error', () => {
  const gate = createAudioGate(null);
  gate.unlock();
  assert.throws(() => new gate.Ctor(), /tap/);
});

test('focus: leaving the page pauses once, coming back resumes, and stop removes the listeners', () => {
  const win = fakeTarget();
  const doc = { hidden: false, ...fakeTarget() };
  const log = [];
  const watch = watchFocus(win, doc, { onAway: () => log.push('away'), onBack: () => log.push('back') });
  win.fire('blur');
  win.fire('blur');
  assert.deepEqual(log, ['away'], 'one pause, not two');
  doc.hidden = false;
  win.fire('focus');
  assert.deepEqual(log, ['away', 'back']);
  doc.hidden = true;
  doc.fire('visibilitychange');
  assert.deepEqual(log, ['away', 'back', 'away']);
  doc.hidden = false;
  doc.fire('visibilitychange');
  assert.deepEqual(log, ['away', 'back', 'away', 'back']);
  watch.stop();
  assert.equal(win.count('blur'), 0);
  assert.equal(doc.count('visibilitychange'), 0);
});

test('errors: a Mirza error shows its own text, any other error shows a plain sentence', () => {
  const mirza = new MgError({ en: 'The score must be a number.', ur: 'score number hona chahiye.' });
  assert.ok(errorScreenText(mirza).includes('score must be a number'));
  const text = errorScreenText(new Error('secret internal detail at line 9 in /tmp/x.js'));
  assert.ok(!/secret|tmp|line 9/.test(text), 'internal text stays out of the page');
  assert.ok(text.length > 10);
});
