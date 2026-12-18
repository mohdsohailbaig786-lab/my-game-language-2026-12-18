// The coin hop example, in both dialects. Every check runs the real example file.
import { readFileSync } from 'node:fs';
import { test, assert } from './harness.js';
import { createGame, replayGame, globalsOf, check } from '../src/mirza.js';

const DIALECTS = [
  { file: 'coins.mg', dialect: 'en', label: 'English' },
  { file: 'ur/coins.mgur', dialect: 'ur', label: 'Roman Urdu' },
];

const load = (file) => readFileSync(new URL(`../examples/${file}`, import.meta.url), 'utf8');

// A stand-in for the browser's saved storage.
function memoryStorage() {
  const data = new Map();
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
  };
}

function start(file, dialect, extra = {}) {
  const made = createGame(load(file), { dialect, seed: 7, ...extra });
  made.game.start();
  return made;
}

// Holds the given keys for one step, then lets them go.
function step(made, keys = []) {
  keys.forEach((k) => made.game.press(k));
  made.game.tick();
  keys.forEach((k) => made.game.release(k));
}

function stepFor(made, frames, keys = []) {
  for (let i = 0; i < frames; i++) step(made, keys);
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

// Starts a game and moves to the play screen.
function inPlay(file, dialect, extra = {}) {
  const made = start(file, dialect, extra);
  step(made, ['Enter']);
  assert.equal(made.vm.sceneName(), 'play');
  return made;
}

for (const d of DIALECTS) {
  const tag = (name) => `${d.label} coins: ${name}`;

  test(tag('the program checks with no errors'), () => {
    const res = check(load(d.file), { dialect: d.dialect });
    assert.equal(res.ok, true);
    assert.deepEqual(res.errors, []);
  });

  test(tag('the game starts on the title screen, and Enter starts a play with 3 lives and 6 coins'), () => {
    const made = start(d.file, d.dialect);
    assert.equal(made.vm.sceneName(), 'title');
    step(made, ['Enter']);
    assert.equal(made.vm.sceneName(), 'play');
    const g = globalsOf(made.vm);
    assert.equal(g.score, 0);
    assert.equal(g.lives, 3);
    assert.equal(g.coins.length, 6);
    assert.equal(g.coins.every((c) => c.alive), true);
  });

  test(tag('Space makes the character jump, and it only jumps from a platform'), () => {
    const log = [];
    const made = inPlay(d.file, d.dialect, { audioCtor: fakeAudio(log) });
    const before = log.length;
    step(made, ['Space']);
    const g = globalsOf(made.vm);
    assert.equal(g.player.ground, false);
    assert.equal(g.player.y < 360, true);
    assert.equal(log.length > before, true);
    // In the air, a second press does nothing new.
    const air = g.player.vy;
    step(made, ['Space']);
    assert.equal(globalsOf(made.vm).player.vy > air, true);
  });

  test(tag('the character lands on the floor and does not fall through it'), () => {
    const made = inPlay(d.file, d.dialect);
    stepFor(made, 120);
    const g = globalsOf(made.vm);
    assert.equal(g.player.ground, true);
    assert.equal(g.player.y, 360);
  });

  test(tag('touching a coin takes it, adds 10 points, and plays the coin sound'), () => {
    const log = [];
    const made = inPlay(d.file, d.dialect, { audioCtor: fakeAudio(log) });
    const g = globalsOf(made.vm);
    const coin = g.coins[0];
    g.player.x = coin.x;
    g.player.y = coin.y;
    const before = log.length;
    step(made);
    assert.equal(coin.alive, false);
    assert.equal(globalsOf(made.vm).score, 10);
    assert.equal(log.length > before, true);
    // The same coin does not give points twice.
    stepFor(made, 5);
    assert.equal(globalsOf(made.vm).score, 10);
  });

  test(tag('a bug touching the character costs one life and sends it back to the start'), () => {
    const made = inPlay(d.file, d.dialect);
    // Wait until the safe time after the start has ended.
    stepFor(made, 100);
    const g = globalsOf(made.vm);
    const walker = g.walkers[0];
    g.player.x = 200;
    g.player.y = 360;
    walker.x = 200;
    walker.y = 360;
    step(made);
    const after = globalsOf(made.vm);
    assert.equal(after.lives, 2);
    assert.equal(after.player.x, 150);
    assert.equal(after.player.y, 360);
  });

  test(tag('right after the start, the safe time means a bug cannot take a life'), () => {
    const made = inPlay(d.file, d.dialect);
    const g = globalsOf(made.vm);
    const walker = g.walkers[0];
    walker.x = g.player.x;
    walker.y = g.player.y;
    step(made);
    assert.equal(globalsOf(made.vm).lives, 3);
  });

  test(tag('collecting all 6 coins switches to the win screen, and saves the score'), () => {
    const storage = memoryStorage();
    const made = inPlay(d.file, d.dialect, { storage });
    const g = globalsOf(made.vm);
    g.player.x = g.coins[0].x;
    g.player.y = g.coins[0].y;
    step(made);
    assert.equal(globalsOf(made.vm).score, 10);
    for (const c of globalsOf(made.vm).coins) c.alive = false;
    step(made);
    assert.equal(made.vm.sceneName(), 'win');
    assert.equal(made.game.best(), 10);
    step(made, ['Enter']);
    assert.equal(made.vm.sceneName(), 'play');
    assert.equal(globalsOf(made.vm).score, 0);
    assert.equal(globalsOf(made.vm).coins.length, 6);
  });

  test(tag('losing the last life switches to the game over screen, and Enter plays again'), () => {
    const storage = memoryStorage();
    const made = inPlay(d.file, d.dialect, { storage });
    // Three real hits from the bug, each after the safe time has run out.
    for (let hit = 0; hit < 3; hit++) {
      stepFor(made, 100);
      const g = globalsOf(made.vm);
      g.walkers[0].x = g.player.x;
      g.walkers[0].y = g.player.y;
      step(made);
    }
    assert.equal(globalsOf(made.vm).lives, 0);
    assert.equal(made.vm.sceneName(), 'over');
    step(made, ['Enter']);
    assert.equal(made.vm.sceneName(), 'play');
    const g = globalsOf(made.vm);
    assert.equal(g.lives, 3);
    assert.equal(g.score, 0);
  });

  test(tag('the same keys replay to the same game state'), () => {
    const src = load(d.file);
    const first = createGame(src, { dialect: d.dialect, seed: 7 });
    const log = first.game.record();
    first.game.start();
    step(first, ['Enter']);
    for (let i = 0; i < 400; i++) {
      step(first, i % 50 < 25 ? ['ArrowRight'] : ['ArrowLeft', 'Space']);
    }
    const again = replayGame(src, { dialect: d.dialect, seed: 7 }, log);
    assert.deepEqual(globalsOf(again.vm), globalsOf(first.vm));
    assert.equal(again.vm.sceneName(), first.vm.sceneName());
  });
}

test('the English and Roman Urdu coin games play the same game', () => {
  const en = inPlay('coins.mg', 'en');
  const ur = inPlay('ur/coins.mgur', 'ur');
  const keysFor = (i) => (i % 60 < 30 ? ['ArrowRight'] : ['ArrowLeft', 'Space']);
  for (let i = 0; i < 500; i++) {
    step(en, keysFor(i));
    step(ur, keysFor(i));
  }
  const a = globalsOf(en.vm);
  const b = globalsOf(ur.vm);
  assert.equal(en.vm.sceneName(), ur.vm.sceneName());
  assert.equal(a.score, b.score);
  assert.equal(a.lives, b.lives);
  assert.equal(a.player.x, b.player.x);
  assert.equal(a.player.y, b.player.y);
  assert.equal(a.coins.filter((c) => c.alive).length, b.coins.filter((c) => c.alive).length);
});
