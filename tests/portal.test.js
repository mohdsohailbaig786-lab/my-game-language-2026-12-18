// Portal events: reportGameOver(score) and adBreak() in the game, and the hooks the page gives them.
// The game logic must come out the same with or without a portal; only the hooks react.
import { test, assert } from './harness.js';
import { createGame, globalsOf } from '../src/mirza.js';
import { Game, startLoop } from '../src/game.js';
import { compileToJs } from '../src/jsbackend.js';
import { loadJs } from '../src/jsload.js';
import { O, getField, setField } from '../src/ops.js';
import { MgError } from '../src/errors.js';

const PROGRAM = `
let n = 0
let overs = 0
when key "Enter" {
  n = n + 1
  reportGameOver(n * 10)
  overs = overs + 1
}
when touch {
  adBreak()
  n = n + 100
}
every frame {
  clear("#000")
}
`;

// A hooks object that records what the game reports.
function recorder() {
  const log = [];
  return {
    log,
    gameOver: (score) => log.push(['gameOver', score]),
    adBreak: (done) => { log.push(['adBreak']); done(); },
  };
}

test('portal: reportGameOver sends the score to the hook and the game state is the same', () => {
  const hooks = recorder();
  const { game, vm } = createGame(PROGRAM, { dialect: 'en', seed: 4, hooks });
  game.start();
  game.press('Enter');
  game.tick();
  game.release('Enter');
  game.press('Enter');
  game.tick();
  assert.deepEqual(hooks.log, [['gameOver', 10], ['gameOver', 20]]);
  assert.equal(globalsOf(vm).n, 2, 'n counts the two presses');
});

test('portal: with no hooks, reportGameOver does nothing and the game runs on', () => {
  const { game } = createGame(PROGRAM, { dialect: 'en', seed: 4 });
  game.start();
  game.press('Enter');
  assert.doesNotThrow(() => game.tick());
});

test('portal: reportGameOver needs a number, with a friendly error', () => {
  const src = 'when key "Enter" {\n  reportGameOver("ten")\n}\n';
  const { game } = createGame(src, { dialect: 'en', seed: 1 });
  game.start();
  game.press('Enter');
  assert.throws(() => game.tick(), (err) => err instanceof MgError && /reportGameOver/.test(err.format()));
});

test('portal: reportGameOver and adBreak take the right number of values', () => {
  assert.throws(() => createGame('when start {\n  reportGameOver()\n}\n', { dialect: 'en' }), /reportGameOver/);
  assert.throws(() => createGame('when start {\n  adBreak(1)\n}\n', { dialect: 'en' }), /adBreak/);
});

test('portal: a Mirza variable may not take the name of a portal builtin', () => {
  assert.throws(() => createGame('let adBreak = 1\n', { dialect: 'en' }), /adBreak/);
});

test('portal: the JavaScript backend reports the same game over', () => {
  const hooks = recorder();
  const prog = compileToJs(PROGRAM, { dialect: 'en' });
  const game = new Game({ seed: 4, hooks });
  game.attach(loadJs(prog, { O, getField, setField, MgError }, game));
  game.start();
  game.press('Enter');
  game.tick();
  game.release('Enter');
  game.press('Enter');
  game.tick();
  game.setPointer(1, 1, true);
  game.tick();
  assert.deepEqual(hooks.log.map((x) => x[0]), ['gameOver', 'gameOver']);
  assert.equal(game.adRequested, true, 'adBreak() asks the loop for a break');
  assert.deepEqual(hooks.log.filter((x) => x[0] === 'gameOver').map((x) => x[1]), [10, 20]);
});

// A stand-in for requestAnimationFrame: the test runs one frame at a time.
function fakeFrames() {
  const saved = globalThis.requestAnimationFrame;
  const saved2 = globalThis.cancelAnimationFrame;
  let pending = null;
  globalThis.requestAnimationFrame = (fn) => { pending = fn; return 1; };
  globalThis.cancelAnimationFrame = () => { pending = null; };
  return {
    run(ms) {
      const fn = pending;
      pending = null;
      if (fn) fn(ms);
    },
    restore() {
      globalThis.requestAnimationFrame = saved;
      globalThis.cancelAnimationFrame = saved2;
    },
  };
}

test('portal: adBreak stops the steps until the page says done, then the game goes on', () => {
  const frames = fakeFrames();
  try {
    const { game } = createGame(PROGRAM, { dialect: 'en', seed: 3 });
    game.start();
    const calls = [];
    let done = null;
    const stop = startLoop(game, { onAdBreak: (d) => { calls.push('break'); done = d; } });
    frames.run(0);
    frames.run(100);
    const before = game.frames;
    game.press('Enter'); // the touch below is the ad request
    game.setPointer(1, 1, true);
    frames.run(200);
    assert.deepEqual(calls, ['break']);
    const held = game.frames;
    frames.run(5000);
    assert.equal(game.frames, held, 'no steps while the ad break runs');
    assert.ok(held > before);
    done();
    frames.run(5016);
    frames.run(5100);
    assert.ok(game.frames > held, 'steps go on after done()');
    stop();
  } finally {
    frames.restore();
  }
});

test('portal: adBreak with no page hook changes nothing in the game', () => {
  const frames = fakeFrames();
  try {
    const { game } = createGame(PROGRAM, { dialect: 'en', seed: 3 });
    game.start();
    game.setPointer(1, 1, true);
    const stop = startLoop(game, {});
    frames.run(0);
    frames.run(100);
    assert.ok(game.frames >= 5, 'the game keeps stepping');
    assert.equal(game.adRequested, false, 'the request is taken');
    stop();
  } finally {
    frames.restore();
  }
});
