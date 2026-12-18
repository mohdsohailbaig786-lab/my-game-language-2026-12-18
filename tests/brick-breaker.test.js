// Brick Breaker in both dialects. The auto-player below reads the game's own state (the bricks, the ball and
// the paddle) and steers the paddle under the ball, so the bounce is aimed at the bricks still standing.
// It runs on the VM and on the JavaScript backend, frame by frame, and it finishes all three levels.
import { readFileSync } from 'node:fs';
import { test, assert } from './harness.js';
import { createGame, globalsOf, check } from '../src/mirza.js';
import { Game } from '../src/game.js';
import { compileToJs } from '../src/jsbackend.js';
import { loadJs } from '../src/jsload.js';
import { O, getField, setField } from '../src/ops.js';
import { MgError } from '../src/errors.js';

const DIALECTS = [
  { file: 'brick-breaker.mg', dialect: 'en', label: 'English' },
  { file: 'ur/brick-breaker.mgur', dialect: 'ur', label: 'Roman Urdu' },
];

const load = (file) => readFileSync(new URL(`../examples/${file}`, import.meta.url), 'utf8');

// One running copy of the game, on the VM or on the JavaScript backend. Both give the same shape of state.
function makeSide(file, dialect, kind) {
  const src = load(file);
  let game;
  let read;
  let sceneName;
  if (kind === 'vm') {
    const made = createGame(src, { dialect, seed: 7 });
    game = made.game;
    read = () => globalsOf(made.vm);
    sceneName = () => made.vm.sceneName();
  } else {
    game = new Game({ seed: 7 });
    const backend = loadJs(compileToJs(src, { dialect }), { O, getField, setField, MgError }, game);
    game.attach(backend);
    read = () => {
      const out = {};
      backend.p.globalNames.forEach((name, i) => {
        out[name] = backend.globals[i];
      });
      return out;
    };
    sceneName = () => backend.sceneName();
  }
  const side = { game, frameTexts: [], scene: () => sceneName() };
  const origText = game.text.bind(game);
  let current = [];
  game.text = (s, x, y, c) => {
    current.push(String(s));
    return origText(s, x, y, c);
  };
  // The state the auto-player and the checks read. aimX is the average x of the bricks still standing (+18 for the middle).
  side.state = () => {
    const g = read();
    const alive = g.bricks.filter((b) => b.alive);
    const aimX = alive.length ? alive.reduce((a, b) => a + b.x + 18, 0) / alive.length : 160;
    return {
      scene: sceneName(),
      level: g.level,
      lives: g.lives,
      score: g.score,
      left: alive.length,
      aimX,
      paddle: { x: g.paddle.x, y: g.paddle.y, w: g.paddle.w },
      ball: { x: g.ball.x, y: g.ball.y, vx: g.ball.vx, vy: g.ball.vy, moving: g.ball.moving },
    };
  };
  // Holds the keys for one frame, then lets them go. Records the text drawn in that frame.
  side.step = (keys = []) => {
    current = [];
    keys.forEach((k) => game.press(k));
    game.tick();
    keys.forEach((k) => game.release(k));
    side.frameTexts.push(current);
    return side.state();
  };
  game.start();
  return side;
}

// The auto-player. Space launches a resting ball. Otherwise the paddle moves so the ball meets it
// off-centre, on the side where the bricks still standing are (aim), or it follows the ball (no aim).
function autoKeys(s, aim = true) {
  const b = s.ball;
  const p = s.paddle;
  const keys = [];
  if (!b.moving) keys.push('Space');
  const side = aim ? (s.aimX > b.x ? 18 : -18) : 0;
  let target = b.x - side - p.w / 2;
  if (!b.moving || b.vy < 0) target = b.x - p.w / 2;
  if (target > p.x + 2) keys.push('ArrowRight');
  else if (target < p.x - 2) keys.push('ArrowLeft');
  return keys;
}

// Moves the paddle to the far side from the ball, so the ball is lost. Used for the life and game-over checks.
function missKeys(s) {
  const keys = [];
  if (!s.ball.moving) keys.push('Space');
  const target = s.ball.x < 160 ? 260 : 0;
  if (s.paddle.x < target - 2) keys.push('ArrowRight');
  else if (s.paddle.x > target + 2) keys.push('ArrowLeft');
  return keys;
}

// Plays with a policy while the game is on the play screen, until done(state) is true or the cap is reached.
function playUntil(side, policy, cap, done = () => false) {
  const trace = [];
  let s = side.state();
  while (s.scene === 'play' && !done(s) && trace.length < cap) {
    s = side.step(policy(s));
    trace.push(s);
  }
  return trace;
}

// The whole game from the title to the end, played by the auto-player. Starts with Enter on the title.
function freshFull(d, kind) {
  const side = makeSide(d.file, d.dialect, kind);
  side.step(['Enter']);
  const trace = playUntil(side, (s) => autoKeys(s), 40000);
  return { side, trace };
}

const CACHE = {};
// freshFull, cached, since several checks read the same run.
function fullRun(d, kind) {
  const key = `${d.dialect}-${kind}`;
  if (!CACHE[key]) CACHE[key] = freshFull(d, kind);
  return CACHE[key];
}

test('brick-breaker: both versions pass the checker with no errors and no warnings', () => {
  for (const d of DIALECTS) {
    const res = check(load(d.file), { dialect: d.dialect });
    assert.equal(res.ok, true, `${d.label}: ${res.errors.join('; ')}`);
    assert.deepEqual(res.warnings, [], `${d.label} warnings`);
  }
});

test('brick-breaker: Enter starts level 1 with 3 lives, 32 bricks, and the ball resting on the paddle', () => {
  for (const d of DIALECTS) {
    const side = makeSide(d.file, d.dialect, 'vm');
    side.step([]);
    assert.ok(side.frameTexts[0].includes('Brick Breaker'), `${d.label}: the title is drawn`);
    const s = side.step(['Enter']);
    assert.equal(s.scene, 'play', d.label);
    assert.equal(s.level, 1, d.label);
    assert.equal(s.lives, 3, d.label);
    assert.equal(s.score, 0, d.label);
    assert.equal(s.left, 32, `${d.label}: level 1 has 4 rows of 8`);
    assert.equal(s.ball.moving, false, `${d.label}: ball waits on the paddle`);
    assert.equal(s.ball.x, s.paddle.x + s.paddle.w / 2, `${d.label}: ball sits in the middle of the paddle`);
  }
});

test('brick-breaker: Space launches the ball up and a little to the right', () => {
  for (const d of DIALECTS) {
    const side = makeSide(d.file, d.dialect, 'vm');
    side.step(['Enter']);
    const s = side.step(['Space']);
    assert.equal(s.ball.moving, true, `${d.label}: ball is moving`);
    assert.ok(s.ball.vy < -2.5 && s.ball.vy > -2.9, `${d.label}: upward speed ${s.ball.vy}`);
    assert.ok(s.ball.vx > 0.5 && s.ball.vx < 0.8, `${d.label}: sideways speed ${s.ball.vx}`);
  }
});

test('brick-breaker: the paddle follows a drag on the screen and the arrow keys move it 5 pixels', () => {
  for (const d of DIALECTS) {
    const side = makeSide(d.file, d.dialect, 'vm');
    side.step(['Enter']);
    side.game.setPointer(200, 300, true);
    assert.equal(side.step([]).paddle.x, 170, `${d.label}: centred under the pointer`);
    side.game.setPointer(20, 300, true);
    assert.equal(side.step([]).paddle.x, 0, `${d.label}: kept on the screen at the left`);
    side.game.setPointer(20, 300, false);
    assert.equal(side.step(['ArrowRight']).paddle.x, 5, `${d.label}: Right moves it 5`);
    assert.equal(side.step(['ArrowLeft']).paddle.x, 0, `${d.label}: Left moves it back`);
  }
});

// Sends the ball at the paddle, aiming the paddle centre `aimOffset` pixels away from the ball. Returns the
// offset the paddle actually hit at (-1 far left, 1 far right) and the ball's sideways speed after that hit.
// Level 1 speed is 2.8, so a hit at offset o must give sideways speed 0.8 * 2.8 * o.
function firstPaddleHit(aimOffset) {
  const side = makeSide('brick-breaker.mg', 'en', 'vm');
  side.step(['Enter']);
  let prev = side.state();
  for (let i = 0; i < 3000; i++) {
    const b = prev.ball;
    const p = prev.paddle;
    const keys = [];
    if (!b.moving) keys.push('Space');
    const target = !b.moving ? p.x : b.x - aimOffset - p.w / 2;
    if (target > p.x + 2) keys.push('ArrowRight');
    else if (target < p.x - 2) keys.push('ArrowLeft');
    const s = side.step(keys);
    if (prev.ball.vy > 0 && s.ball.vy < 0 && s.ball.y > 340) {
      const offset = Math.max(-1, Math.min(1, (s.ball.x - (s.paddle.x + s.paddle.w / 2)) / (s.paddle.w / 2)));
      return { offset, vx: s.ball.vx };
    }
    prev = s;
  }
  return { offset: NaN, vx: NaN };
}

test('brick-breaker: where the ball meets the paddle sets its bounce angle', () => {
  const middle = firstPaddleHit(0);
  const rightEdge = firstPaddleHit(22);
  const leftEdge = firstPaddleHit(-22);
  // The sideways speed follows the hit position exactly: 0.8 * speed * offset.
  for (const h of [middle, rightEdge, leftEdge]) {
    assert.ok(Math.abs(h.vx - 0.8 * 2.8 * h.offset) < 1e-9, `bounce speed ${h.vx} for hit offset ${h.offset}`);
  }
  assert.ok(Math.abs(middle.offset) < 0.3, `middle hit: offset ${middle.offset}`);
  // The paddle moves 5 pixels a frame, so an aimed hit can land a little short of the aim. The sides are still clear.
  assert.ok(rightEdge.offset > 0.4, `right-side hit: offset ${rightEdge.offset}`);
  assert.ok(leftEdge.offset < -0.2, `left-side hit: offset ${leftEdge.offset}`);
});

test('brick-breaker: losing the ball costs one life and the ball goes back on the paddle', () => {
  for (const d of DIALECTS) {
    const side = makeSide(d.file, d.dialect, 'vm');
    side.step(['Enter']);
    const trace = playUntil(side, missKeys, 20000, (s) => s.lives < 3);
    const s = trace[trace.length - 1];
    assert.equal(s.lives, 2, `${d.label}: one life lost`);
    assert.equal(s.scene, 'play', `${d.label}: still playing`);
    assert.equal(s.ball.moving, false, `${d.label}: ball is back on the paddle`);
    assert.equal(s.ball.x, s.paddle.x + s.paddle.w / 2, `${d.label}: ball is in the middle of the paddle`);
  }
});

test('brick-breaker: the auto-player clears level 1 and level 2 starts with 40 bricks, 3 lives', () => {
  for (const d of DIALECTS) {
    const { trace } = fullRun(d, 'vm');
    const i = trace.findIndex((s) => s.level === 2);
    assert.ok(i > 0, `${d.label}: reached level 2`);
    assert.ok(i < 8000, `${d.label}: level 1 cleared within 8000 frames (${i})`);
    assert.equal(trace[i - 1].level, 1, `${d.label}: level 1 until the last brick`);
    assert.equal(trace[i].left, 40, `${d.label}: level 2 has 5 rows of 8`);
    assert.equal(trace[i].lives, 3, `${d.label}: no life lost on level 1`);
    assert.equal(trace[i].score, 320, `${d.label}: 32 bricks at 10 points`);
  }
});

test('brick-breaker: the auto-player clears all three levels and reaches the win screen', () => {
  for (const d of DIALECTS) {
    const { trace } = fullRun(d, 'vm');
    const last = trace[trace.length - 1];
    assert.equal(last.scene, 'win', `${d.label}: win screen`);
    assert.equal(last.level, 3, `${d.label}: on level 3 when it ends`);
    assert.equal(last.lives, 3, `${d.label}: finished with 3 lives`);
    assert.equal(last.score, 1200, `${d.label}: 120 bricks at 10 points`);
    assert.equal(last.left, 0, `${d.label}: no bricks left`);
  }
});

test('brick-breaker: Enter on the win screen starts a new run at level 1 with 3 lives and no score', () => {
  for (const d of DIALECTS) {
    const { side } = freshFull(d, 'vm');
    assert.equal(side.scene(), 'win', `${d.label}: on the win screen`);
    const s = side.step(['Enter']);
    assert.equal(s.scene, 'play', d.label);
    assert.equal(s.level, 1, d.label);
    assert.equal(s.lives, 3, d.label);
    assert.equal(s.score, 0, d.label);
    assert.equal(s.left, 32, d.label);
  }
});

test('brick-breaker: three lost balls end the game on the game over screen, and Enter starts again', () => {
  for (const d of DIALECTS) {
    const side = makeSide(d.file, d.dialect, 'vm');
    side.step(['Enter']);
    const trace = playUntil(side, missKeys, 40000);
    assert.equal(side.scene(), 'over', `${d.label}: game over after 3 lives`);
    assert.equal(trace[trace.length - 1].lives, 0, `${d.label}: no lives left`);
    // The game over screen draws from its first frame, so let one frame pass before reading its text.
    side.step([]);
    const gameOverText = d.dialect === 'en' ? 'Game over' : 'Khel khatam';
    assert.ok(side.frameTexts[side.frameTexts.length - 1].includes(gameOverText), `${d.label}: game over text`);
    const s = side.step(['Enter']);
    assert.equal(s.scene, 'play', d.label);
    assert.equal(s.lives, 3, d.label);
    assert.equal(s.score, 0, d.label);
  }
});

test('brick-breaker: the JavaScript backend matches the VM on the whole game, frame by frame', () => {
  for (const d of DIALECTS) {
    const vm = fullRun(d, 'vm');
    const js = fullRun(d, 'js');
    assert.equal(js.trace.length, vm.trace.length, `${d.label}: same number of frames`);
    for (let i = 0; i < vm.trace.length; i++) {
      assert.deepEqual(js.trace[i], vm.trace[i], `${d.label}: state at frame ${i}`);
      assert.deepEqual(js.side.frameTexts[i + 1], vm.side.frameTexts[i + 1], `${d.label}: text drawn at frame ${i}`);
    }
  }
});

test('brick-breaker: the English and Roman Urdu versions play the whole game the same way', () => {
  const en = fullRun(DIALECTS[0], 'vm').trace;
  const ur = fullRun(DIALECTS[1], 'vm').trace;
  assert.deepEqual(ur, en);
});
