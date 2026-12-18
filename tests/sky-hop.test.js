// Sky Hop, the platform game, in both dialects. Every check runs the real example file.
// The scripted replay below finishes all three levels. It was planned with a search over the
// hopper's moves, and it is run here on the VM and on the JavaScript backend, frame by frame.
import { readFileSync } from 'node:fs';
import { test, assert } from './harness.js';
import { createGame, globalsOf, check } from '../src/mirza.js';
import { Game } from '../src/game.js';
import { compileToJs } from '../src/jsbackend.js';
import { loadJs } from '../src/jsload.js';
import { O, getField, setField } from '../src/ops.js';
import { MgError } from '../src/errors.js';

const DIALECTS = [
  { file: 'sky-hop.mg', dialect: 'en', label: 'English' },
  { file: 'ur/sky-hop.mgur', dialect: 'ur', label: 'Roman Urdu' },
];

const load = (file) => readFileSync(new URL(`../examples/${file}`, import.meta.url), 'utf8');

// Route tokens: R = hold ArrowRight, L = hold ArrowLeft, J = hold Space, "." = no key.
// A number after a token repeats it for that many frames. RJ is right and jump in one frame.
const RUNS = {
  start: 'R34 .30',
  level1: 'R11 RJ R44 L12 LJ L14 RJ R39 RJ R13',
  level2: 'R23 RJ R31 RJ R13 L7 LJ L29 LJ L21 R16 RJ R39 RJ R15',
  level3: 'R13 RJ R17 RJ L . R18 RJ R18 RJ R13 L2 LJ L16 LJ L4 . R4 L6 LJ L9',
};

// Turns the run-length tokens into one list of keys per frame.
function expand(text) {
  const frames = [];
  for (const tok of text.trim().split(/\s+/)) {
    const m = /^([A-Z.]+)(\d*)$/.exec(tok);
    const count = m[2] ? Number(m[2]) : 1;
    const keys = [];
    if (m[1] !== '.') {
      for (const ch of m[1]) {
        if (ch === 'R') keys.push('ArrowRight');
        else if (ch === 'L') keys.push('ArrowLeft');
        else if (ch === 'J') keys.push('Space');
      }
    }
    for (let i = 0; i < count; i++) frames.push(keys);
  }
  return frames;
}

// Frame 0 is Enter on the title. Then the fall, then the three levels.
function fullPlan() {
  return [['Enter'], ...expand(RUNS.start), ...expand(RUNS.level1), ...expand(RUNS.level2), ...expand(RUNS.level3)];
}

// Frames through the flag of each level, counted from frame 0 of fullPlan().
function levelEnds() {
  const a = 1 + expand(RUNS.start).length;
  const b = a + expand(RUNS.level1).length;
  const c = b + expand(RUNS.level2).length;
  const d = c + expand(RUNS.level3).length;
  return { flag1: b, flag2: c, win: d };
}

// One running copy of the game. The VM and the JS backend both use this shape.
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
  const side = { game, texts: [], frameTexts: [], scene: () => sceneName() };
  const origText = game.text.bind(game);
  let current = [];
  game.text = (s, x, y, c) => {
    current.push(String(s));
    side.texts.push(String(s));
    return origText(s, x, y, c);
  };
  side.state = () => {
    const g = read();
    return {
      scene: sceneName(),
      level: g.level,
      lives: g.lives,
      score: g.score,
      x: g.player.x,
      y: g.player.y,
      vy: g.player.vy,
      ground: g.player.ground,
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

// Plays a list of frames and returns the state after each one.
function play(side, frames) {
  return frames.map((keys) => side.step(keys));
}

test('sky-hop: both versions pass the checker with no errors and no warnings', () => {
  for (const d of DIALECTS) {
    const res = check(load(d.file), { dialect: d.dialect });
    assert.equal(res.ok, true, `${d.label}: ${res.errors.join('; ')}`);
    assert.deepEqual(res.warnings, [], `${d.label} warnings`);
  }
});

test('sky-hop: Enter leaves the title and starts level 1 with 3 lives', () => {
  for (const d of DIALECTS) {
    const side = makeSide(d.file, d.dialect, 'vm');
    assert.equal(side.scene(), 'title', d.label);
    side.step([]);
    assert.ok(side.texts.includes('Sky Hop'), `${d.label}: the title is drawn`);
    const s = side.step(['Enter']);
    assert.equal(s.scene, 'play', d.label);
    assert.equal(s.level, 1, d.label);
    assert.equal(s.lives, 3, d.label);
    assert.equal(s.score, 0, d.label);
  }
});

test('sky-hop: Space jumps off the floor and the hopper lands again on the floor', () => {
  for (const d of DIALECTS) {
    const side = makeSide(d.file, d.dialect, 'vm');
    side.step(['Enter']);
    assert.equal(side.state().ground, true, `${d.label}: starts on the floor`);
    const up = side.step(['Space']);
    assert.equal(up.ground, false, `${d.label}: in the air after the jump`);
    assert.equal(up.vy, -10, `${d.label}: jump speed after one step of gravity`);
    assert.ok(up.y < 360, `${d.label}: moved up`);
    let landed = null;
    for (let i = 0; i < 60 && !landed; i++) {
      const s = side.step([]);
      if (s.ground) landed = s;
    }
    assert.ok(landed, `${d.label}: lands again`);
    assert.equal(landed.y, 360, `${d.label}: lands on the floor top`);
    assert.equal(landed.lives, 3, `${d.label}: a normal jump costs no life`);
  }
});

test('sky-hop: falling through the floor gap costs one life and puts the hopper back at the start', () => {
  for (const d of DIALECTS) {
    const side = makeSide(d.file, d.dialect, 'vm');
    side.step(['Enter']);
    play(side, expand(RUNS.start));
    const s = side.state();
    assert.equal(s.scene, 'play', `${d.label}: still playing`);
    assert.equal(s.lives, 2, `${d.label}: one life lost`);
    assert.equal(s.level, 1, `${d.label}: still on level 1`);
    assert.equal(s.x, 20, `${d.label}: back at the start x`);
    assert.equal(s.y, 360, `${d.label}: back at the start y`);
    assert.equal(s.ground, true, `${d.label}: standing again`);
  }
});

test('sky-hop: the replay finishes all three levels and reaches the win screen', () => {
  for (const d of DIALECTS) {
    const side = makeSide(d.file, d.dialect, 'vm');
    const trace = play(side, fullPlan());
    const { flag1, flag2, win } = levelEnds();
    // The frame of the flag switches the level, so the state after it shows the new level.
    assert.equal(trace[flag1 - 2].level, 1, `${d.label}: level 1 until its flag`);
    assert.equal(trace[flag1 - 1].level, 2, `${d.label}: level 2 after the first flag`);
    assert.equal(trace[flag1 - 1].score, 140, `${d.label}: level 1 score: 4 coins and the flag`);
    assert.equal(trace[flag1 - 1].lives, 2, `${d.label}: level 1 done with 2 lives`);
    assert.equal(trace[flag2 - 1].level, 3, `${d.label}: level 3 after the second flag`);
    assert.equal(trace[flag2 - 1].score, 290, `${d.label}: level 2 score: 5 coins and the flag`);
    assert.equal(trace[win - 1].scene, 'win', `${d.label}: win screen after level 3`);
    assert.equal(trace[win - 1].score, 450, `${d.label}: 15 coins and 3 flags`);
    assert.equal(trace[win - 1].lives, 2, `${d.label}: finished with 2 lives`);
  }
});

test('sky-hop: the coins left at the start of each level are 4, 5 and 6', () => {
  for (const d of DIALECTS) {
    const side = makeSide(d.file, d.dialect, 'vm');
    play(side, fullPlan());
    const { flag1, flag2 } = levelEnds();
    // The English line says "Coins left N", the Roman Urdu line says "Sikke baaki N".
    const coinsLeft = (frame) => {
      const line = side.frameTexts[frame].find((t) => /^(Coins left|Sikke baaki) \d+$/.test(t));
      return line === undefined ? undefined : Number(line.split(' ').pop());
    };
    assert.equal(coinsLeft(1), 4, `${d.label}: level 1 starts with 4 coins`);
    assert.equal(coinsLeft(flag1), 5, `${d.label}: level 2 starts with 5 coins`);
    assert.equal(coinsLeft(flag2), 6, `${d.label}: level 3 starts with 6 coins`);
  }
});

test('sky-hop: Enter on the win screen starts a new run at level 1 with 3 lives and no score', () => {
  for (const d of DIALECTS) {
    const side = makeSide(d.file, d.dialect, 'vm');
    play(side, fullPlan());
    assert.equal(side.scene(), 'win', `${d.label}: on the win screen`);
    const s = side.step(['Enter']);
    assert.equal(s.scene, 'play', d.label);
    assert.equal(s.level, 1, d.label);
    assert.equal(s.lives, 3, d.label);
    assert.equal(s.score, 0, d.label);
  }
});

test('sky-hop: three falls end the game on the game over screen, and Enter starts again', () => {
  for (const d of DIALECTS) {
    const side = makeSide(d.file, d.dialect, 'vm');
    side.step(['Enter']);
    for (let i = 0; i < 3; i++) play(side, expand(RUNS.start));
    assert.equal(side.scene(), 'over', `${d.label}: game over after 3 lives`);
    assert.equal(side.state().lives, 0, d.label);
    assert.ok(side.texts.includes('Game over') || side.texts.includes('Khel khatam'), `${d.label}: game over text`);
    const s = side.step(['Enter']);
    assert.equal(s.scene, 'play', d.label);
    assert.equal(s.lives, 3, d.label);
    assert.equal(s.score, 0, d.label);
  }
});

test('sky-hop: the goal hint points to the flag, in both dialects', () => {
  const en = makeSide('sky-hop.mg', 'en', 'vm');
  en.step(['Enter']);
  en.step([]);
  assert.ok(en.texts.includes('Flag is to the right'), 'English hint');
  const ur = makeSide('ur/sky-hop.mgur', 'ur', 'vm');
  ur.step(['Enter']);
  ur.step([]);
  assert.ok(ur.texts.includes('Jhanda daayen taraf hai'), 'Roman Urdu hint');
});

test('sky-hop: the JavaScript backend matches the VM on the whole replay, frame by frame', () => {
  for (const d of DIALECTS) {
    const vm = makeSide(d.file, d.dialect, 'vm');
    const js = makeSide(d.file, d.dialect, 'js');
    const frames = fullPlan();
    for (let i = 0; i < frames.length; i++) {
      const a = vm.step(frames[i]);
      const b = js.step(frames[i]);
      assert.deepEqual(b, a, `${d.label}: state at frame ${i}`);
      assert.deepEqual(js.frameTexts[i], vm.frameTexts[i], `${d.label}: text drawn at frame ${i}`);
    }
  }
});

test('sky-hop: the English and Roman Urdu versions play the replay the same way', () => {
  const en = makeSide('sky-hop.mg', 'en', 'vm');
  const ur = makeSide('ur/sky-hop.mgur', 'ur', 'vm');
  const frames = fullPlan();
  assert.deepEqual(play(ur, frames), play(en, frames));
});
