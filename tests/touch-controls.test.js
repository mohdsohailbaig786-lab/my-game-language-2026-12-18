// Touch controls, sound mute and pause for the playground. No real browser: a small DOM
// stand-in (below) lets the buttons be pressed from Node. The page itself is only checked
// to parse; a real phone or browser was not used for these tests.
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { test, assert } from './harness.js';
import { createGame, globalsOf } from '../src/mirza.js';
import { startLoop } from '../src/game.js';
import { BUTTONS, MIN_TOUCH_PX, mountControls, readFlag, writeFlag, PREF_MUTED } from '../web/controls.js';

const load = (file) => readFileSync(new URL(`../examples/${file}`, import.meta.url), 'utf8');

// A minimal element: enough for mountControls (children, listeners, style, attributes).
class StubElement {
  constructor(tag) {
    this.tag = tag;
    this.textContent = '';
    this.style = {};
    this.attrs = {};
    this.children = [];
    this.listeners = {};
  }
  addEventListener(type, fn) {
    (this.listeners[type] = this.listeners[type] || []).push(fn);
  }
  appendChild(child) {
    this.children.push(child);
    return child;
  }
  setAttribute(name, value) {
    this.attrs[name] = String(value);
  }
  getAttribute(name) {
    return this.attrs[name] ?? null;
  }
  // Fires an event the way a browser would, with a preventDefault we can inspect.
  dispatch(type, extra = {}) {
    const ev = { defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, ...extra };
    for (const fn of this.listeners[type] || []) fn(ev);
    return ev;
  }
}

const stubDoc = { createElement: (tag) => new StubElement(tag) };

function mountWithLog() {
  const root = new StubElement('div');
  const log = [];
  const controls = mountControls(stubDoc, root, {
    press: (k) => log.push(['press', k]),
    release: (k) => log.push(['release', k]),
    togglePause: () => log.push(['pause']),
    toggleMute: () => log.push(['mute']),
  });
  const button = (label) => root.children.find((b) => b.textContent === label);
  return { root, controls, log, button };
}

function memoryStorage() {
  const data = new Map();
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
  };
}

// A WebAudio-style context that logs each oscillator it makes.
function fakeAudio(log) {
  return class FakeAudio {
    constructor() {
      this.currentTime = 0;
      this.destination = {};
    }
    createOscillator() {
      const osc = { type: '', frequency: { value: 0 }, connect() {}, start() {}, stop() {} };
      log.push(osc);
      return osc;
    }
    createGain() {
      return { gain: { value: 0 }, connect() {} };
    }
  };
}

test('touch pad has left, right, up, down, jump or fire, and enter buttons', () => {
  const labels = BUTTONS.map((b) => b.label);
  assert.deepEqual(labels, ['Left', 'Right', 'Up', 'Down', 'Jump / Fire', 'Enter']);
  // Each button sends the same key name the keyboard sends.
  assert.deepEqual(BUTTONS.map((b) => b.key), ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'Enter']);
});

test('every touch button and toggle is at least 44 px in each direction', () => {
  const { root } = mountWithLog();
  const buttons = root.children.filter((el) => el.tag === 'button');
  assert.equal(buttons.length, BUTTONS.length + 2); // plus Pause and Sound
  assert.equal(MIN_TOUCH_PX, 44);
  for (const b of buttons) {
    assert.ok(parseInt(b.style.minWidth, 10) >= 44, `width of "${b.textContent}"`);
    assert.ok(parseInt(b.style.minHeight, 10) >= 44, `height of "${b.textContent}"`);
  }
});

test('pressing a key button sends its key down, and letting go sends it up', () => {
  const { button, log } = mountWithLog();
  const left = button('Left');
  const ev = left.dispatch('pointerdown');
  assert.equal(ev.defaultPrevented, true, 'the page must not scroll or zoom on a tap');
  left.dispatch('pointerup');
  assert.deepEqual(log, [['press', 'ArrowLeft'], ['release', 'ArrowLeft']]);
});

test('a cancelled or slid-off touch still lets go of the key', () => {
  const { button, log } = mountWithLog();
  const jump = button('Jump / Fire');
  jump.dispatch('pointerdown');
  jump.dispatch('pointercancel');
  jump.dispatch('pointerdown');
  jump.dispatch('pointerleave');
  assert.deepEqual(log.map((x) => x[0] + ' ' + x[1]), ['press Space', 'release Space', 'press Space', 'release Space']);
});

test('two buttons held at once send two keys (left and jump together)', () => {
  const { button, log } = mountWithLog();
  button('Left').dispatch('pointerdown');
  button('Jump / Fire').dispatch('pointerdown');
  button('Left').dispatch('pointerup');
  button('Jump / Fire').dispatch('pointerup');
  assert.deepEqual(log.map((x) => x[1]), ['ArrowLeft', 'Space', 'ArrowLeft', 'Space']);
});

test('the pause and sound buttons call their handlers and show the state', () => {
  const { button, log, controls } = mountWithLog();
  button('Pause').dispatch('click');
  button('Sound on').dispatch('click');
  assert.deepEqual(log, [['pause'], ['mute']]);

  controls.setPaused(true);
  assert.equal(controls.pauseButton.textContent, 'Resume');
  assert.equal(controls.pauseButton.getAttribute('aria-pressed'), 'true');
  controls.setPaused(false);
  assert.equal(controls.pauseButton.textContent, 'Pause');

  controls.setMuted(true);
  assert.equal(controls.muteButton.textContent, 'Sound off');
  assert.equal(controls.muteButton.getAttribute('aria-pressed'), 'true');
  controls.setMuted(false);
  assert.equal(controls.muteButton.textContent, 'Sound on');
});

test('the sound setting is remembered in storage, and a broken storage does not crash', () => {
  const store = memoryStorage();
  assert.equal(readFlag(store, PREF_MUTED), false, 'off until someone turns it on');
  writeFlag(store, PREF_MUTED, true);
  assert.equal(readFlag(store, PREF_MUTED), true);
  writeFlag(store, PREF_MUTED, false);
  assert.equal(readFlag(store, PREF_MUTED), false);

  const broken = {
    getItem() { throw new Error('storage is blocked'); },
    setItem() { throw new Error('storage is full'); },
  };
  assert.equal(readFlag(broken, PREF_MUTED), false);
  writeFlag(broken, PREF_MUTED, true); // must not throw
  assert.equal(readFlag(null, PREF_MUTED), false);
});

test('a muted game makes no sound, and the game itself runs the same', () => {
  const made = (muted) => {
    const log = [];
    const { game, vm } = createGame(load('coins.mg'), {
      dialect: 'en', seed: 5, muted, audioCtor: fakeAudio(log),
    });
    game.start();
    return { game, vm, log };
  };
  const quiet = made(true);
  const loud = made(false);
  // The coin game starts on its title screen, so Enter is pressed first, the same for both runs.
  for (const m of [quiet, loud]) m.game.press('Enter');
  for (let i = 0; i < 400; i++) {
    quiet.game.tick();
    loud.game.tick();
  }
  assert.equal(quiet.log.length, 0, 'no tones while muted');
  assert.ok(loud.log.length > 0, 'the unmuted run does make tones (so the test means something)');
  assert.deepEqual(globalsOf(quiet.vm), globalsOf(loud.vm), 'mute does not change the game');
});

test('turning sound off in the middle of a game stops the tones at once', () => {
  const log = [];
  const { game } = createGame(load('shooter.mg'), { dialect: 'en', seed: 3, audioCtor: fakeAudio(log) });
  game.start();
  game.setMuted(true);
  game.sound('shoot');
  game.beep(440, 50);
  assert.equal(log.length, 0);
  game.setMuted(false);
  game.sound('shoot');
  assert.ok(log.length > 0);
});

test('an unknown sound name still fails when muted', () => {
  const { game } = createGame(load('shooter.mg'), { dialect: 'en', seed: 3, muted: true });
  game.start();
  assert.throws(() => game.sound('nahi-hai'), /no sound named/);
});

// A requestAnimationFrame stand-in: frames run only when the test asks for them.
function fakeFrames() {
  const queue = [];
  const saved = globalThis.requestAnimationFrame;
  const savedCancel = globalThis.cancelAnimationFrame;
  globalThis.requestAnimationFrame = (fn) => { queue.push(fn); return queue.length; };
  globalThis.cancelAnimationFrame = () => {};
  return {
    run(now) {
      const fn = queue.shift();
      if (fn) fn(now);
    },
    restore() {
      globalThis.requestAnimationFrame = saved;
      globalThis.cancelAnimationFrame = savedCancel;
    },
  };
}

test('pausing stops the steps, and resuming carries on without a jump', () => {
  const frames = fakeFrames();
  try {
    const { game } = createGame(load('catch.mg'), { dialect: 'en', seed: 2 });
    game.start();
    let paused = false;
    const stop = startLoop(game, { isPaused: () => paused });
    frames.run(0);
    frames.run(100); // about 100 ms of game time
    const before = game.frames;
    assert.ok(before >= 5 && before <= 6, `about 6 steps in 100 ms, got ${before}`);

    paused = true;
    frames.run(200);
    frames.run(5000); // five seconds paused
    assert.equal(game.frames, before, 'no steps while paused');

    paused = false;
    frames.run(5016);
    assert.ok(game.frames - before <= 1, 'after the pause only the time since the pause counts');
    stop();
  } finally {
    frames.restore();
  }
});

test('the touch pad plays shooter: Enter starts, Left and Space move and fire', () => {
  const { game, vm } = createGame(load('shooter.mg'), { dialect: 'en', seed: 11 });
  game.start();
  const root = new StubElement('div');
  mountControls(stubDoc, root, {
    press: (k) => game.press(k),
    release: (k) => game.release(k),
    togglePause: () => {},
    toggleMute: () => {},
  });
  const button = (label) => root.children.find((b) => b.textContent === label);
  const tap = (label, frames = 1) => {
    button(label).dispatch('pointerdown');
    game.tick();
    button(label).dispatch('pointerup');
    for (let i = 1; i < frames; i++) game.tick();
  };
  assert.equal(vm.sceneName(), 'title');
  tap('Enter');
  assert.equal(vm.sceneName(), 'play', 'Enter button starts the game');

  const g0 = globalsOf(vm);
  const x0 = g0.player.x;
  button('Left').dispatch('pointerdown');
  for (let i = 0; i < 10; i++) game.tick();
  button('Left').dispatch('pointerup');
  assert.ok(globalsOf(vm).player.x < x0, 'Left button moves the ship left');

  tap('Jump / Fire', 3);
  assert.ok(globalsOf(vm).bullets.length > 0, 'Jump / Fire button fires');
});

test('every example can be started and played for a while with only the touch pad', () => {
  const files = [
    'snake.mg', 'catch.mg', 'ur/catch.mgur', 'ur/snake.mgur', 'dodge.mg', 'ur/dodge.mgur',
    'shooter.mg', 'ur/shooter.mgur', 'coins.mg', 'ur/coins.mgur',
  ];
  for (const file of files) {
    const dialect = file.endsWith('.mgur') ? 'ur' : 'en';
    const { game, vm } = createGame(load(file), { dialect, seed: 4 });
    game.start();
    const root = new StubElement('div');
    mountControls(stubDoc, root, {
      press: (k) => game.press(k),
      release: (k) => game.release(k),
      togglePause: () => {},
      toggleMute: () => {},
    });
    const buttons = root.children.filter((b) => b.tag === 'button' && b.getAttribute('data-key'));
    // Tap Enter, then hold each direction and the jump button in turn, for 600 frames.
    const enter = buttons.find((b) => b.getAttribute('data-key') === 'Enter');
    enter.dispatch('pointerdown');
    game.tick();
    enter.dispatch('pointerup');
    const keys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'Space', 'ArrowDown'];
    for (let i = 0; i < 600; i++) {
      const b = buttons.find((x) => x.getAttribute('data-key') === keys[Math.floor(i / 30) % keys.length]);
      if (i % 30 === 0) b.dispatch('pointerdown');
      if (i % 30 === 20) b.dispatch('pointerup');
      game.tick();
    }
    assert.ok(game.frames >= 600, `${file} runs without a game error`);
    assert.notEqual(vm.sceneName(), 'title', `${file} left the title after Enter`);
  }
});

test('the playground page script parses (checked in Node, not in a browser)', () => {
  const html = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
  const m = html.match(/<script type="module">([\s\S]*?)<\/script>/);
  assert.ok(m, 'the page has a module script');
  const dir = mkdtempSync(join(tmpdir(), 'mirza-page-'));
  try {
    const file = join(dir, 'page.mjs');
    writeFileSync(file, m[1]);
    execFileSync(process.execPath, ['--check', file]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
