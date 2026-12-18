// Particles: burst() makes small dots inside a scene. They move, fade, are capped, are
// cleared when the scene changes, and replay the same way every time.
import { test, assert } from './harness.js';
import { createGame, replayGame } from '../src/mirza.js';
import { MgError } from '../src/errors.js';
import { MAX_PARTICLES, MAX_BURST, MAX_LIFE } from '../src/game.js';

// A fake drawing surface that counts the small squares drawn.
function fakeCtx() {
  const c = { fills: 0, fillStyle: '', globalAlpha: 1 };
  c.fillRect = () => { c.fills++; };
  c.clear = () => {};
  c.fillText = () => {};
  return c;
}

// Runs a program on one scene and returns the printed lines.
function runPrinting(src, dialect, presses = {}, frames = 1) {
  const out = [];
  const made = createGame(src, { dialect, seed: 5, onPrint: (l) => out.push(l) });
  made.game.start();
  for (let f = 0; f < frames; f++) {
    if (presses[f]) made.game.press(presses[f]);
    made.game.tick();
    if (presses[f]) made.game.release(presses[f]);
  }
  return { made, out };
}

const EN = `
scene play {
  every frame {
    print(particleCount())
  }
  when key "Space" {
    burst(50, 60, "gold", 12, 30)
  }
  when key "Enter" {
    switch over
  }
}

scene over {
  every frame {
    print(particleCount())
  }
}
`;

const UR = `
manzar play {
  har frame {
    likho(particleCount())
  }
  jab key "Space" {
    burst(50, 60, "gold", 12, 30)
  }
  jab key "Enter" {
    badlo over
  }
}

manzar over {
  har frame {
    likho(particleCount())
  }
}
`;

for (const [dialect, src, label] of [['en', EN, 'English'], ['ur', UR, 'Roman Urdu']]) {
  test(`${label}: a burst makes the given number of dots, and they show in the count`, () => {
    const { out } = runPrinting(src, dialect, { 1: 'Space' }, 3);
    assert.deepEqual(out, ['0', '12', '12']);
  });

  test(`${label}: each dot dies after its life in frames`, () => {
    const { out } = runPrinting(src, dialect, { 1: 'Space' }, 33);
    // The burst happens on frame 1. Life is 30 frames, so the dots are still there on frame 30
    // and gone on frame 31.
    assert.equal(out[1], '12');
    assert.equal(out[30], '12');
    assert.equal(out[31], '0');
    assert.equal(out[32], '0');
  });

  test(`${label}: entering another scene clears the dots of the old one`, () => {
    const { out } = runPrinting(src, dialect, { 1: 'Space', 3: 'Enter' }, 6);
    assert.equal(out[2], '12');
    assert.equal(out[3], '0', 'the scene over starts with no dots');
  });
}

test('a burst never makes more than the per-burst cap, even if asked for more', () => {
  const made = createGame(`every frame {\n  burst(10, 10, "red", 1000, 10)\n}`, { seed: 1 });
  made.game.start();
  made.game.tick();
  assert.equal(made.game.particles.length, MAX_BURST);
});

test('the total of dots alive is capped, so frames stay quick', () => {
  const src = `scene play {\n  when key "Space" {\n    burst(10, 10, "red", 60, 120)\n  }\n}`;
  const made = createGame(src, { seed: 1 });
  made.game.start();
  for (let i = 0; i < 10; i++) {
    made.game.press('Space');
    made.game.tick();
    made.game.release('Space');
  }
  assert.equal(made.game.particles.length, MAX_PARTICLES);
  // Every dot has a life no longer than the cap, so the count can never grow past the cap.
  assert.ok(made.game.particles.every((p) => p.max <= MAX_LIFE));
});

test('a life longer than the cap is cut to the cap, and at least one frame', () => {
  const made = createGame(`scene play {\n  when key "Space" {\n    burst(0, 0, "red", 2, 100000)\n    burst(0, 0, "red", 2, 0)\n  }\n}`, { seed: 1 });
  made.game.start();
  made.game.press('Space');
  made.game.tick();
  const lives = made.game.particles.map((p) => p.max);
  assert.ok(lives.includes(MAX_LIFE));
  assert.ok(lives.includes(1));
});

test('a count of 0 makes no dots', () => {
  const made = createGame(`every frame {\n  burst(10, 10, "red", 0, 10)\n}`, { seed: 1 });
  made.game.start();
  made.game.tick();
  assert.equal(made.game.particles.length, 0);
});

test('the same seed makes the same dots in the same places, and a replay matches', () => {
  const src = `scene play {\n  every frame {\n    if frameCount() % 7 == 0 {\n      burst(100, 200, "gold", 9, 40)\n    }\n  }\n}`;
  const first = createGame(src, { seed: 9 });
  const log = first.game.record();
  first.game.start();
  for (let i = 0; i < 120; i++) first.game.tick();
  const again = replayGame(src, { seed: 9 }, log);
  assert.ok(first.game.particles.length > 0);
  assert.deepEqual(again.game.particles, first.game.particles);
  const other = createGame(src, { seed: 10 });
  other.game.start();
  for (let i = 0; i < 120; i++) other.game.tick();
  assert.notDeepEqual(other.game.particles, first.game.particles);
});

test('dots are drawn once per frame while they live, as small squares', () => {
  const made = createGame(`scene play {\n  when key "Space" {\n    burst(50, 60, "gold", 5, 4)\n  }\n}`, { seed: 2 });
  const ctx = fakeCtx();
  made.game.ctx = ctx;
  made.game.start();
  made.game.press('Space');
  made.game.tick();
  assert.equal(ctx.fills, 5);
  made.game.release('Space');
  made.game.tick();
  made.game.tick();
  assert.equal(ctx.fills, 5 + 5 + 5);
  made.game.tick();
  made.game.tick();
  assert.equal(made.game.particles.length, 0);
});

test('with reduced motion the dots still move and count, but nothing is drawn', () => {
  const src = `scene play {\n  when key "Space" {\n    burst(50, 60, "gold", 5, 4)\n  }\n}`;
  const calm = createGame(src, { seed: 2, reducedMotion: true });
  const ctx = fakeCtx();
  calm.game.ctx = ctx;
  calm.game.start();
  calm.game.press('Space');
  calm.game.tick();
  assert.equal(ctx.fills, 0);
  assert.equal(calm.game.particles.length, 5);
  const normal = createGame(src, { seed: 2 });
  normal.game.start();
  normal.game.press('Space');
  normal.game.tick();
  assert.deepEqual(calm.game.particles, normal.game.particles);
});

test('a burst with text for the count gives a friendly error with the line', () => {
  const made = createGame(`scene play {\n  every frame {\n    burst(1, 2, "red", "many", 10)\n  }\n}`, { seed: 1 });
  made.game.start();
  assert.throws(() => made.game.tick(), (e) => e instanceof MgError
    && /needs a number for value 4/.test(e.message)
    && e.line === 3);
});

test('burst with the wrong number of values gives a friendly error', () => {
  assert.throws(() => createGame('burst(1, 2)', { seed: 1 }).game.start(), (e) => e instanceof MgError
    && /"burst" needs 5 value/.test(e.message));
});
