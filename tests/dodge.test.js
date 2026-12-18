// Dodge tests, run in both dialects with the same checks. Headless, with a fixed seed.
import { test, assert } from './harness.js';
import { createGame, replayGame, globalsOf } from '../src/mirza.js';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const read = (p) => readFileSync(join(here, '..', 'examples', p), 'utf8');

const DIALECTS = [
  {
    label: 'English',
    file: 'dodge.mg',
    dialect: 'en',
    names: { screen: 'screen', shipX: 'shipX', shipY: 'shipY', ulkaX: 'meteorX', ulkaY: 'meteorY', score: 'score' },
    shuru: 'title', khel: 'play', khatam: 'over',
  },
  {
    label: 'Roman Urdu',
    file: 'ur/dodge.mgur',
    dialect: 'ur',
    names: { screen: 'parda', shipX: 'jahazX', shipY: 'jahazY', ulkaX: 'ulkaX', ulkaY: 'ulkaY', score: 'score' },
    shuru: 'shuru', khel: 'khel', khatam: 'khatam',
  },
];

// Reads a game variable by its name.
function get(made, name) {
  return globalsOf(made.vm)[name];
}

// Changes a game variable from the test, to set up a case.
function set(made, name, value) {
  const i = made.program.globalNames.indexOf(name);
  assert.ok(i >= 0, `no variable named ${name}`);
  made.vm.globals[i] = value;
}

// Runs frames. script maps a frame number to the keys pressed on that frame.
function play(made, script, frames) {
  for (let f = 0; f < frames; f++) {
    const keys = script[f] || [];
    keys.forEach((k) => made.game.press(k));
    made.game.tick();
    keys.forEach((k) => made.game.release(k));
  }
}

// Holds one key down for a number of frames, the way a player does.
function hold(made, key, frames) {
  for (let f = 0; f < frames; f++) {
    made.game.press(key);
    made.game.tick();
    made.game.release(key);
  }
}

for (const d of DIALECTS) {
  const src = read(d.file);
  const n = d.names;
  const start = (seed = 5) => {
    const made = createGame(src, { dialect: d.dialect, seed });
    made.game.start();
    return made;
  };
  const begin = (made) => play(made, { 0: ['Enter'] }, 1);
  const screen = (made) => get(made, n.screen);
  const meteors = (made) => get(made, n.ulkaX).length;

  test(`${d.label} dodge: the title screen waits for Enter or a touch`, () => {
    const made = start();
    play(made, {}, 120);
    assert.equal(screen(made), d.shuru);
    assert.equal(meteors(made), 0, 'no meteors before the game starts');
    begin(made);
    assert.equal(screen(made), d.khel);
  });

  test(`${d.label} dodge: arrow keys move the ship five pixels a frame`, () => {
    const made = start();
    begin(made);
    const x0 = get(made, n.shipX);
    hold(made, 'ArrowLeft', 1);
    assert.equal(get(made, n.shipX), x0 - 5);
    hold(made, 'ArrowRight', 2);
    assert.equal(get(made, n.shipX), x0 + 5);
  });

  test(`${d.label} dodge: the ship stays inside the screen`, () => {
    const made = start();
    begin(made);
    hold(made, 'ArrowLeft', 80);
    assert.equal(get(made, n.shipX), 0);
    hold(made, 'ArrowRight', 120);
    assert.equal(get(made, n.shipX), 288);
  });

  test(`${d.label} dodge: a new meteor comes about every 45 frames`, () => {
    const made = start();
    begin(made);
    play(made, {}, 50);
    assert.ok(meteors(made) >= 1, 'at least one meteor after 50 frames');
  });

  test(`${d.label} dodge: a meteor that touches the ship ends the game`, () => {
    const made = start();
    begin(made);
    set(made, n.ulkaX, [get(made, n.shipX)]);
    set(made, n.ulkaY, [350]);
    play(made, {}, 1);
    assert.equal(screen(made), d.khatam);
  });

  test(`${d.label} dodge: a meteor that gets past the ship scores a point`, () => {
    const made = start();
    begin(made);
    set(made, n.ulkaX, [0]);
    set(made, n.ulkaY, [398]);
    play(made, {}, 1);
    assert.equal(get(made, n.score), 1);
    assert.equal(meteors(made), 0);
    assert.equal(screen(made), d.khel);
  });

  test(`${d.label} dodge: the best score is kept after the game ends`, () => {
    const made = start();
    begin(made);
    set(made, n.ulkaX, [0]);
    set(made, n.ulkaY, [398]);
    play(made, {}, 1);
    set(made, n.ulkaX, [get(made, n.shipX)]);
    set(made, n.ulkaY, [350]);
    play(made, {}, 1);
    assert.equal(screen(made), d.khatam);
    assert.equal(made.game.best(), 1);
  });

  test(`${d.label} dodge: Enter or a touch after game over starts a fresh game`, () => {
    const made = start();
    begin(made);
    set(made, n.ulkaX, [get(made, n.shipX)]);
    set(made, n.ulkaY, [350]);
    play(made, {}, 1);
    assert.equal(screen(made), d.khatam);
    play(made, { 0: ['Enter'] }, 1);
    assert.equal(screen(made), d.khel);
    assert.equal(get(made, n.score), 0);
    assert.equal(meteors(made), 0);
    set(made, n.ulkaX, [get(made, n.shipX)]);
    set(made, n.ulkaY, [350]);
    play(made, {}, 1);
    made.game.setPointer(160, 200, true);
    made.game.tick();
    made.game.setPointer(160, 200, false);
    assert.equal(screen(made), d.khel, 'a touch on a playing game does not restart it');
  });

  test(`${d.label} dodge: a recorded run replays to the same final state`, () => {
    const made = createGame(src, { dialect: d.dialect, seed: 9 });
    made.game.start();
    const log = made.game.record();
    play(made, { 0: ['Enter'], 40: ['ArrowLeft'], 90: ['ArrowRight'] }, 400);
    const replayed = replayGame(src, { dialect: d.dialect, seed: 9 }, log);
    assert.deepEqual(globalsOf(replayed.vm), globalsOf(made.vm));
  });
}

test('the English and Roman Urdu dodge games match on the same seed and keys', () => {
  const script = { 0: ['Enter'], 30: ['ArrowLeft'], 120: ['ArrowRight'], 200: ['ArrowLeft'] };
  const en = createGame(read('dodge.mg'), { dialect: 'en', seed: 21 });
  const ur = createGame(read('ur/dodge.mgur'), { dialect: 'ur', seed: 21 });
  en.game.start();
  ur.game.start();
  play(en, script, 600);
  play(ur, script, 600);
  // The screen names differ on purpose (title and shuru), so compare the numbers and lists.
  const a = Object.values(globalsOf(en.vm)).slice(1);
  const b = Object.values(globalsOf(ur.vm)).slice(1);
  assert.deepEqual(b, a);
});
