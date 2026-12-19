// A slow phone owes several steps in one frame. The game must still run every step (so its speed
// stays the same), but only the last step of the frame is drawn.
import { test, assert } from './harness.js';
import { createGame } from '../src/mirza.js';
import { startLoop, STEP_MS } from '../src/game.js';

const PROGRAM = `
let n = 0
every frame {
  n = n + 1
  clear("#000")
}
`;

function run(frameMs, totalMs) {
  const saved = globalThis.requestAnimationFrame;
  const saved2 = globalThis.cancelAnimationFrame;
  let pending = null;
  globalThis.requestAnimationFrame = (fn) => { pending = fn; return 1; };
  globalThis.cancelAnimationFrame = () => { pending = null; };
  try {
    let draws = 0;
    const ctx = { set fillStyle(v) {}, fillRect() { draws++; }, fillText() {} };
    const { game } = createGame(PROGRAM, { dialect: 'en', seed: 1, ctx });
    game.start();
    const stop = startLoop(game, {});
    let t = 0;
    let frames = 0;
    while (t <= totalMs) {
      const fn = pending;
      pending = null;
      if (fn) fn(t);
      t += frameMs;
      frames++;
    }
    stop();
    return { steps: game.frames, draws, frames, ctxKept: game.ctx === ctx };
  } finally {
    globalThis.requestAnimationFrame = saved;
    globalThis.cancelAnimationFrame = saved2;
  }
}

test('slow phone: 10 frames per second still runs about 60 steps per second', () => {
  const fast = run(STEP_MS, 2000);
  const slow = run(100, 2000);
  assert.ok(Math.abs(slow.steps - fast.steps) <= 8, `steps ${slow.steps} vs ${fast.steps}`);
  assert.ok(slow.ctxKept, 'the drawing context is put back');
});

test('slow phone: only one draw per screen frame, not one per step', () => {
  const slow = run(100, 2000);
  assert.ok(slow.draws <= slow.frames + 2, `draws ${slow.draws}, frames ${slow.frames}`);
});
