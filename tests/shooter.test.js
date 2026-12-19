// The space shooter example, in both dialects. Every check runs the real example file.
import { readFileSync } from 'node:fs';
import { test, assert } from './harness.js';
import { createGame, replayGame, globalsOf, check } from '../src/mirza.js';

const DIALECTS = [
  { file: 'shooter.mg', dialect: 'en', label: 'English' },
  { file: 'ur/shooter.mgur', dialect: 'ur', label: 'Roman Urdu' },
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
  const made = createGame(load(file), { dialect, seed: 11, ...extra });
  made.game.start();
  return made;
}

// Holds the given keys for one step, then lets them go.
function step(made, keys = []) {
  keys.forEach((k) => made.game.press(k));
  made.game.tick();
  keys.forEach((k) => made.game.release(k));
}

// A simple player. On the title and game over screens it presses Enter. In play it moves
// under the first ship on the screen and keeps Space held to fire.
function botStep(made) {
  if (made.vm.sceneName() !== 'play') {
    step(made, ['Enter']);
    return;
  }
  const g = globalsOf(made.vm);
  const target = g.enemies.find((e) => e.alive);
  const aim = target ? target.x - 2 : g.player.x;
  const keys = ['Space'];
  if (g.player.x < aim - 2) keys.push('ArrowRight');
  if (g.player.x > aim + 2) keys.push('ArrowLeft');
  step(made, keys);
}

function botFor(made, frames) {
  for (let i = 0; i < frames; i++) botStep(made);
}

// Plays until the game is over, or gives up after a long time.
function botUntilOver(made, maxFrames = 6000) {
  for (let i = 0; i < maxFrames; i++) {
    if (made.vm.sceneName() === 'over') return true;
    botStep(made);
  }
  return made.vm.sceneName() === 'over';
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

for (const d of DIALECTS) {
  const tag = (name) => `${d.label} shooter: ${name}`;

  test(tag('the program checks with no errors'), () => {
    const res = check(load(d.file), { dialect: d.dialect });
    assert.equal(res.ok, true);
    assert.deepEqual(res.errors, []);
  });

  test(tag('the game starts on the title screen, and Enter starts a play with 3 lives'), () => {
    const made = start(d.file, d.dialect);
    assert.equal(made.vm.sceneName(), 'title');
    step(made, ['Enter']);
    assert.equal(made.vm.sceneName(), 'play');
    const g = globalsOf(made.vm);
    assert.equal(g.score, 0);
    assert.equal(g.lives, 3);
    assert.equal(g.player.x, 144);
  });

  test(tag('arrow keys move the ship, and it stays on the screen'), () => {
    const made = start(d.file, d.dialect);
    step(made, ['Enter']);
    for (let i = 0; i < 100; i++) step(made, ['ArrowLeft']);
    assert.equal(globalsOf(made.vm).player.x, 0);
    for (let i = 0; i < 100; i++) step(made, ['ArrowRight']);
    assert.equal(globalsOf(made.vm).player.x, 300);
  });

  test(tag('holding Space fires one bullet every 12 frames'), () => {
    const made = start(d.file, d.dialect);
    step(made, ['Enter']);
    for (let i = 0; i < 36; i++) step(made, ['Space']);
    assert.equal(globalsOf(made.vm).bullets.length, 3);
  });

  test(tag('a bullet that leaves the top of the screen is removed'), () => {
    const made = start(d.file, d.dialect);
    step(made, ['Enter']);
    step(made, ['Space']);
    assert.equal(globalsOf(made.vm).bullets.length, 1);
    for (let i = 0; i < 60; i++) step(made);
    assert.equal(globalsOf(made.vm).bullets.length, 0);
  });

  test(tag('ships that reach the bottom take lives until the game is over'), () => {
    const made = start(d.file, d.dialect);
    step(made, ['Enter']);
    assert.equal(botUntilOver(made, 4000), true);
    const g = globalsOf(made.vm);
    assert.equal(made.vm.sceneName(), 'over');
    assert.equal(g.lives <= 0, true);
  });

  test(tag('the bot shoots ships down, and the score goes up in steps of 10'), () => {
    const made = start(d.file, d.dialect);
    botFor(made, 900);
    const g = globalsOf(made.vm);
    assert.equal(g.score > 0, true);
    assert.equal(g.score % 10, 0);
  });

  test(tag('game over saves the best score, and Enter plays again from zero'), () => {
    const storage = memoryStorage();
    const made = start(d.file, d.dialect, { storage });
    assert.equal(botUntilOver(made), true);
    const score = globalsOf(made.vm).score;
    assert.equal(score > 0, true);
    assert.equal(made.game.best(), score);
    step(made, ['Enter']);
    assert.equal(made.vm.sceneName(), 'play');
    const g = globalsOf(made.vm);
    assert.equal(g.score, 0);
    assert.equal(g.lives, 3);
    assert.equal(made.game.best(), score);
  });

  test(tag('sounds play during the game, with no error'), () => {
    const log = [];
    const made = start(d.file, d.dialect, { audioCtor: fakeAudio(log) });
    botFor(made, 900);
    assert.equal(log.length > 0, true);
  });

  test(tag('a ship that runs into your ship costs one life, is removed, and plays the hit sound'), () => {
    const log = [];
    const made = start(d.file, d.dialect, { audioCtor: fakeAudio(log) });
    step(made, ['Enter']);
    // Wait for the first ship to spawn, then move it onto our ship.
    for (let i = 0; i < 60; i++) step(made);
    const g = globalsOf(made.vm);
    assert.equal(g.enemies.length > 0, true);
    const target = g.enemies[0];
    target.x = g.player.x;
    target.y = g.player.y;
    const before = log.length;
    step(made);
    const after = globalsOf(made.vm);
    assert.equal(after.lives, 2);
    assert.equal(after.enemies.includes(target), false);
    assert.equal(log.length > before, true);
  });

  test(tag('the same keys replay to the same game state'), () => {
    const src = load(d.file);
    const first = createGame(src, { dialect: d.dialect, seed: 11 });
    const log = first.game.record();
    first.game.start();
    botFor(first, 700);
    const again = replayGame(src, { dialect: d.dialect, seed: 11 }, log);
    assert.deepEqual(globalsOf(again.vm), globalsOf(first.vm));
    assert.equal(again.vm.sceneName(), first.vm.sceneName());
  });
}

for (const d of DIALECTS) {
  const tag = (name) => `${d.label} shooter: ${name}`;

  test(tag('Space or the fire pad starts the game from the title, as Enter does'), () => {
    const made = start(d.file, d.dialect);
    assert.equal(made.vm.sceneName(), 'title');
    step(made, ['Space']);
    assert.equal(made.vm.sceneName(), 'play');
  });

  test(tag('Space also plays again from the game over screen'), () => {
    const made = start(d.file, d.dialect);
    assert.equal(botUntilOver(made), true);
    step(made, ['Space']);
    assert.equal(made.vm.sceneName(), 'play');
  });

  test(tag('a ship that only grazes the corner of our ship does not cost a life'), () => {
    const made = start(d.file, d.dialect);
    step(made, ['Enter']);
    for (let i = 0; i < 60; i++) step(made);
    const g = globalsOf(made.vm);
    const target = g.enemies[0];
    assert.equal(g.enemies.length > 0, true);
    // Its right edge sits just left of our ship's (inset) box, so the two do not overlap.
    target.x = g.player.x - 15;
    target.y = g.player.y - 40;
    const livesBefore = g.lives;
    step(made);
    assert.equal(globalsOf(made.vm).lives, livesBefore);
  });

  test(tag('on-screen text is short enough to fit the 320 pixel picture'), () => {
    // Every literal text(...) line is checked at about 9.6 pixels a character (16 px monospace).
    const lines = [...load(d.file).matchAll(/text\("([^"]*)",\s*(\d+),\s*(\d+)/g)];
    assert.equal(lines.length >= 7, true, 'found the text lines');
    for (const [, words, x] of lines) {
      const right = Number(x) + words.length * 9.6;
      assert.equal(right <= 320, true, `"${words}" would run to ${right.toFixed(0)} px`);
    }
  });
}

test('the English and Roman Urdu shooters play the same game', () => {
  const en = start('shooter.mg', 'en');
  const ur = start('ur/shooter.mgur', 'ur');
  botFor(en, 1200);
  botFor(ur, 1200);
  const a = globalsOf(en.vm);
  const b = globalsOf(ur.vm);
  assert.equal(en.vm.sceneName(), ur.vm.sceneName());
  assert.equal(a.score, b.score);
  assert.equal(a.lives, b.lives);
  assert.equal(a.player.x, b.player.x);
});
