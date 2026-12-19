// Catch tests, run in both dialects with the same checks. Headless, with a fixed seed.
import { test, assert } from './harness.js';
import { createGame, globalsOf } from '../src/mirza.js';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const read = (p) => readFileSync(join(here, '..', 'examples', p), 'utf8');

const DIALECTS = [
  {
    label: 'English',
    file: 'catch.mg',
    dialect: 'en',
    names: { basketX: 'basketX', dotX: 'dotX', dotY: 'dotY', dotSpeed: 'dotSpeed', caught: 'caught', missed: 'missed', over: 'over', started: 'started' },
  },
  {
    label: 'Roman Urdu',
    file: 'ur/catch.mgur',
    dialect: 'ur',
    names: { basketX: 'tokriX', dotX: 'giriX', dotY: 'giriY', dotSpeed: 'giriRaftar', caught: 'pakri', missed: 'chhooti', over: 'khatam', started: 'chalu' },
  },
];

const SEED = 4;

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

for (const d of DIALECTS) {
  const src = read(d.file);
  const n = d.names;

  // A game that has started, with the basket parked on the left so no dot is caught by accident.
  const start = () => {
    const made = createGame(src, { dialect: d.dialect, seed: SEED });
    made.game.start();
    play(made, { 0: ['Enter'] }, 1);
    return made;
  };

  test(`${d.label} catch: no dots fall until the game is started`, () => {
    const made = createGame(src, { dialect: d.dialect, seed: SEED });
    made.game.start();
    set(made, n.dotY, 100);
    play(made, {}, 30);
    assert.equal(get(made, n.dotY), 100, 'the dot stays where it is on the title screen');
    assert.equal(get(made, n.started), false);
  });

  test(`${d.label} catch: Enter starts the game, then dots fall`, () => {
    const made = createGame(src, { dialect: d.dialect, seed: SEED });
    made.game.start();
    play(made, { 0: ['Enter'] }, 1);
    assert.equal(get(made, n.started), true, 'Enter starts the game');
    set(made, n.dotY, 100);
    play(made, {}, 2);
    assert.ok(get(made, n.dotY) > 100, 'the dot falls once the game has started');
  });

  test(`${d.label} catch: three missed dots end the game, and Enter plays again`, () => {
    const made = start();
    set(made, n.missed, 2);
    set(made, n.dotX, 0);
    set(made, n.dotY, 399);
    play(made, {}, 1);
    assert.equal(get(made, n.missed), 3, 'the dot went past the bottom');
    assert.equal(get(made, n.over), true, 'three misses end the game');
    play(made, { 0: ['Enter'] }, 1);
    assert.equal(get(made, n.over), false, 'Enter after game over starts a new game');
    assert.equal(get(made, n.missed), 0, 'the misses are cleared');
    assert.equal(get(made, n.caught), 0, 'the catches are cleared');
  });

  test(`${d.label} catch: the dot speed stops growing at 5`, () => {
    const made = start();
    set(made, n.dotSpeed, 4.95);
    set(made, n.basketX, 100);
    set(made, n.dotX, 100);
    set(made, n.dotY, 355);
    play(made, {}, 1);
    assert.equal(get(made, n.caught), 1, 'the basket caught the dot');
    assert.equal(get(made, n.dotSpeed), 5, 'speed is capped at 5');
  });
}
