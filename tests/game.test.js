import { test, assert } from './harness.js';
import { createGame, replayGame } from '../src/mirza.js';
import { mulberry32, STEP_MS } from '../src/game.js';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const snake = readFileSync(join(here, '..', 'examples', 'snake.mg'), 'utf8');
const catchGame = readFileSync(join(here, '..', 'examples', 'catch.mg'), 'utf8');

// A canvas-like context that records what was drawn, so tests can see draw calls.
function fakeCtx() {
  const calls = [];
  const rec = (name) => (...args) => calls.push([name, ...args]);
  return {
    calls,
    fillStyle: '',
    font: '',
    beginPath: rec('beginPath'),
    arc: rec('arc'),
    fill: rec('fill'),
    fillRect: rec('fillRect'),
    fillText: rec('fillText'),
  };
}

// Memory-only storage, like the browser's local storage.
function memStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
}

function globals(vm) {
  const out = {};
  vm.p.globalNames.forEach((name, i) => {
    out[name] = vm.globals[i];
  });
  return out;
}

test('the random number generator gives the same numbers for the same seed', () => {
  const a = mulberry32(42);
  const b = mulberry32(42);
  const xs = Array.from({ length: 5 }, () => a());
  const ys = Array.from({ length: 5 }, () => b());
  assert.deepEqual(xs, ys);
  assert.ok(xs.every((v) => v >= 0 && v < 1));
});

test('two runs with the same seed end in the same state', () => {
  const run = () => {
    const made = createGame(snake, { seed: 5 });
    made.game.start();
    for (let f = 0; f < 120; f++) made.game.tick();
    return globals(made.vm);
  };
  assert.deepEqual(run(), run());
});

test('a snake that keeps going right hits the wall and the game ends', () => {
  const made = createGame(snake, { seed: 3 });
  made.game.start();
  made.game.press('Enter'); // the snake waits on the title screen until Enter or a tap
  made.game.tick();
  made.game.release('Enter');
  for (let f = 0; f < 400; f++) made.game.tick();
  assert.equal(globals(made.vm).over, true);
});

test('drawing sends calls to the canvas context', () => {
  const ctx = fakeCtx();
  const made = createGame(catchGame, { seed: 2, ctx });
  made.game.start();
  made.game.tick();
  const names = ctx.calls.map((c) => c[0]);
  assert.ok(names.includes('fillRect'));
  assert.ok(names.includes('arc'));
  const clear = ctx.calls.find((c) => c[0] === 'fillRect');
  assert.deepEqual(clear.slice(1, 5), [0, 0, 320, 400]);
});

test('the best score is saved and read back through storage', () => {
  const storage = memStorage();
  const src = 'when start {\n  saveBest(7)\n  saveBest(3)\n}';
  const out = [];
  const made = createGame(src, { storage, onPrint: (l) => out.push(l) });
  made.game.start();
  assert.equal(storage.getItem('mirza-best'), '7');
  assert.deepEqual(out, []);
  const again = createGame('print(bestScore())', { storage, onPrint: (l) => out.push(l) });
  again.game.start();
  assert.deepEqual(out, ['7']);
});

test('replay of a recorded run gives the same final state', () => {
  const src = catchGame;
  const made = createGame(src, { seed: 11 });
  made.game.start();
  const log = made.game.record();
  for (let f = 0; f < 200; f++) {
    if (f === 20) made.game.press('ArrowRight');
    if (f === 60) made.game.release('ArrowRight');
    made.game.tick();
  }
  const replayed = replayGame(src, { seed: 11 }, log);
  assert.deepEqual(globals(replayed.vm), globals(made.vm));
});

test('a wrong type in a game call gives a friendly error with the line', () => {
  const made = createGame('rect(1, 2, 3, 4, 5)', {});
  assert.throws(() => made.game.start(), /"rect" needs a text|needs some text/);
});

test('the fixed step is 1000 / 60 milliseconds', () => {
  assert.ok(Math.abs(STEP_MS - 1000 / 60) < 1e-12);
});

test('releaseAll lets go of held keys and the pointer, so nothing stays stuck', () => {
  const src = 'let held = 0\nevery frame {\n  if keyDown("ArrowLeft") {\n    held = held + 1\n  }\n}\n';
  const made = createGame(src, {});
  made.game.start();
  made.game.press('ArrowLeft');
  made.game.tick();
  made.game.tick();
  assert.equal(globals(made.vm).held, 2, 'pressed key counts for each frame it is held');
  made.game.setPointer(10, 10, true);
  made.game.releaseAll();
  assert.equal(made.game.pointer.down, false, 'pointer is up after releaseAll');
  made.game.tick();
  assert.equal(globals(made.vm).held, 2, 'the key no longer counts after releaseAll');
});

test('a touch that starts while the pointer is already down is counted once', () => {
  const src = 'let taps = 0\nwhen touch {\n  taps = taps + 1\n}\nevery frame {\n  clear("#000")\n}\n';
  const made = createGame(src, {});
  made.game.start();
  made.game.setPointer(1, 1, true);
  made.game.setPointer(2, 2, true);
  made.game.setPointer(3, 3, false);
  made.game.setPointer(4, 4, true);
  made.game.tick();
  assert.equal(globals(made.vm).taps, 2, 'two separate touches, not three moves');
});
