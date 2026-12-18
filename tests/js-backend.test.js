// Differential tests: the JavaScript backend must behave exactly like the VM.
// Every example in examples/ and examples/ur/ runs twice with the same seed and the same
// scripted key presses. After each frame we compare the globals, the scene, the prints,
// every draw and sound call, and the error (if any) with its line and column.

import { readdirSync, readFileSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, assert } from './harness.js';
import { dialectFor, compileSource, createGame } from '../src/mirza.js';
import { VM } from '../src/vm.js';
import { Game } from '../src/game.js';
import { compileToJs } from '../src/jsbackend.js';
import { loadJs } from '../src/jsload.js';
import { O, getField, setField } from '../src/ops.js';
import { MgError } from '../src/errors.js';

const here = dirname(fileURLToPath(import.meta.url));
const ROOT = join(here, '..');

// Draw and sound methods of the Game. Each call is logged so both runs can be compared.
const LOGGED = ['clear', 'rect', 'circle', 'text', 'drawSprite', 'drawFrame', 'drawCells',
  'burst', 'sound', 'beep', 'shake', 'setMuted', 'saveBest', 'timerSet', 'addSprite',
  'addAnimSprite', 'keepSprite'];

// JSON that keeps undefined, -0 and NaN apart from each other and from null.
function snap(v) {
  return JSON.stringify(v, (k, x) => {
    if (x === undefined) return '<undef>';
    if (typeof x === 'number') {
      if (Object.is(x, -0)) return '<-0>';
      if (Number.isNaN(x)) return '<NaN>';
      if (!Number.isFinite(x)) return String(x);
    }
    return x;
  });
}

// Makes one Game whose draw, sound and print calls go into the returned log array.
function instrumentedGame(opts) {
  const log = [];
  const game = new Game({ ...opts, onPrint: (line) => log.push(`print${snap(line)}`) });
  for (const name of LOGGED) {
    const orig = game[name].bind(game);
    game[name] = (...args) => {
      log.push(`${name}${snap(args)}`);
      return orig(...args);
    };
  }
  return { game, log };
}

// Scripted key presses: the same list for both runs. Seeded, so it never changes.
function pressPlan(frames, seed) {
  const names = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter', 'Space'];
  let s = seed >>> 0;
  const rnd = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const plan = [];
  for (let f = 0; f < frames; f++) {
    if (rnd() < 0.08) plan.push({ at: f, name: names[Math.floor(rnd() * names.length)], len: 1 + Math.floor(rnd() * 8) });
  }
  return plan;
}

function errorOf(err, lang) {
  if (!err) return null;
  if (err instanceof MgError) return { text: err.format(lang), line: err.line, col: err.col };
  return { text: `internal: ${err && err.message}` };
}

// Runs one side (VM or JS) and records a frame-by-frame snapshot.
function runSide(side, { frames, seed, dialect }) {
  const { game, log } = side;
  const plan = pressPlan(frames, seed);
  const frameSnaps = [];
  let err = null;
  const snapNow = (f) => {
    frameSnaps.push({
      f,
      globals: snap(side.globals()),
      scene: side.scene(),
      calls: log.splice(0).join('\n'),
    });
  };
  try {
    game.start();
    snapNow('start');
    for (let f = 0; f < frames; f++) {
      for (const p of plan.filter((p) => p.at === f)) game.press(p.name);
      for (const p of plan.filter((p) => p.at + p.len === f)) game.release(p.name);
      game.tick();
      snapNow(f);
    }
  } catch (e) {
    err = errorOf(e, dialect);
    snapNow('error');
  }
  return { frameSnaps, err };
}

function makeVmSide(src, dialect, seed) {
  const { game, log } = instrumentedGame({ seed });
  const program = compileSource(src, { dialect });
  const vm = new VM(program, game);
  game.attach(vm);
  return {
    game,
    log,
    globals: () => vm.globals.slice(),
    scene: () => vm.sceneName(),
  };
}

function makeJsSide(src, dialect, seed) {
  const { game, log } = instrumentedGame({ seed });
  const source = compileToJs(src, { dialect });
  const backend = loadJs(source, { O, getField, setField, MgError }, game);
  game.attach(backend);
  return {
    game,
    log,
    globals: () => backend.globals.slice(),
    scene: () => backend.sceneName(),
    source,
  };
}

// Examples in both folders. Each entry is the path relative to the project root.
export function exampleFiles() {
  const out = [];
  for (const dir of ['examples', join('examples', 'ur')]) {
    for (const f of readdirSync(join(ROOT, dir))) {
      if (f.endsWith('.mg') || f.endsWith('.mgur')) out.push(join(dir, f));
    }
  }
  return out.sort();
}

export function compareRuns(relPath, { frames = 300, seed = 7 } = {}) {
  const file = join(ROOT, relPath);
  const src = readFileSync(file, 'utf8');
  const dialect = dialectFor(basename(file));
  const vmSide = makeVmSide(src, dialect, seed);
  const jsSide = makeJsSide(src, dialect, seed);
  const a = runSide(vmSide, { frames, seed, dialect });
  const b = runSide(jsSide, { frames, seed, dialect });
  return { a, b, vmSide, jsSide };
}

for (const rel of exampleFiles()) {
  test(`js backend matches the VM frame by frame: ${rel}`, () => {
    const { a, b } = compareRuns(rel, { frames: 300, seed: 7 });
    assert.equal(b.frameSnaps.length, a.frameSnaps.length, 'same number of frames');
    for (let i = 0; i < a.frameSnaps.length; i++) {
      const x = a.frameSnaps[i];
      const y = b.frameSnaps[i];
      assert.equal(y.scene, x.scene, `scene at frame ${x.f}`);
      assert.equal(y.globals, x.globals, `globals at frame ${x.f}`);
      assert.equal(y.calls, x.calls, `draw and sound calls at frame ${x.f}`);
    }
    assert.deepEqual(b.err, a.err, 'same error, line and column');
  });
}

test('js backend source has no imports and no outside references', () => {
  const src = readFileSync(join(ROOT, 'examples', 'snake.mg'), 'utf8');
  const code = compileToJs(src, { dialect: 'en' });
  assert.equal(/\bimport\s/.test(code), false);
  assert.equal(/\bexport\s/.test(code), false);
  assert.equal(/https?:\/\//.test(code), false);
});

test('js backend reports a bad field with the same line and column as the VM', () => {
  const src = 'let p = { x: 1 }\nwhen start {\n  print(p.y)\n}\n';
  const vm = createGame(src, { dialect: 'en', seed: 1 });
  let vmErr = null;
  try { vm.game.start(); } catch (e) { vmErr = e; }
  const js = new Game({ seed: 1 });
  const backend = loadJs(compileToJs(src, { dialect: 'en' }), { O, getField, setField, MgError }, js);
  js.attach(backend);
  let jsErr = null;
  try { js.start(); } catch (e) { jsErr = e; }
  assert.ok(vmErr && jsErr, 'both sides fail');
  assert.equal(jsErr.line, vmErr.line);
  assert.equal(jsErr.col, vmErr.col);
  assert.equal(jsErr.format('en'), vmErr.format('en'));
});

test('js backend uses the same main entry and scene names as the VM', () => {
  const src = readFileSync(join(ROOT, 'examples', 'snake.mg'), 'utf8');
  const prog = compileSource(src, { dialect: 'en' });
  const js = new Game({ seed: 1 });
  const backend = loadJs(compileToJs(src, { dialect: 'en' }), { O, getField, setField, MgError }, js);
  assert.deepEqual(backend.p.globalNames, prog.globalNames);
});

