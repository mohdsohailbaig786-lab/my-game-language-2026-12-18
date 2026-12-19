#!/usr/bin/env node
// Measures how fast Mirza runs on THIS machine, and prints the numbers as they came out.
// Usage: node bin/bench.js
// Nothing here is a promise about other computers or phones: run it on the device you care about.
// It times three things: reading (check) and compiling each example, how long the VM and the
// JavaScript backend take to run a loop of 4,000 rounds, and how many game frames per second
// each one can run for the tile game (a frame is one 60-per-second tick of the game loop).
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve as resolvePath } from 'node:path';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';
import { check, createGame, dialectFor } from '../src/mirza.js';
import { compileToJs } from '../src/jsbackend.js';
import { loadJs } from '../src/jsload.js';
import { O, getField, setField } from '../src/ops.js';
import { MgError } from '../src/errors.js';
import { Game } from '../src/game.js';

const ROOT = resolvePath(dirname(fileURLToPath(import.meta.url)), '..');
const EXAMPLES = join(ROOT, 'examples');
const REPEATS = 15;

// Runs fn many times and returns the median time in milliseconds, so one slow run does not decide it.
function medianMs(fn, repeats = REPEATS) {
  const times = [];
  for (let i = 0; i < repeats; i++) {
    const t0 = performance.now();
    fn();
    times.push(performance.now() - t0);
  }
  times.sort((a, b) => a - b);
  return times[Math.floor(times.length / 2)];
}

// Every example file, English and Roman Urdu, with the dialect it is written in.
function exampleFiles() {
  const out = [];
  for (const dir of [EXAMPLES, join(EXAMPLES, 'ur')]) {
    for (const name of readdirSync(dir).sort()) {
      if (!/\.(mg|mgur)$/.test(name)) continue;
      out.push({ name: dir === EXAMPLES ? name : `ur/${name}`, path: join(dir, name), dialect: dialectFor(name) });
    }
  }
  return out;
}

// A loop of 4,000 rounds: a while loop with a counter, a sum, and a list read.
const LOOP_SRC = `let total = 0
let i = 0
let xs = newList()
push(xs, 3)
push(xs, 5)
while i < 4000 {
  total = total + at(xs, i % 2) + i % 7
  i = i + 1
}
print(total)
`;

// Starts a loop program on the VM and returns the printed lines.
function runVm(src, dialect) {
  const out = [];
  const { game } = createGame(src, { dialect, seed: 1, onPrint: (l) => out.push(l) });
  game.start();
  return out;
}

// Starts the same program on the JavaScript backend and returns the printed lines.
function runJs(src, dialect) {
  const out = [];
  const game = new Game({ seed: 1, onPrint: (l) => out.push(l) });
  const backend = loadJs(compileToJs(src, { dialect }), { O, getField, setField, MgError }, game);
  game.attach(backend);
  game.start();
  return out;
}

// Runs the tile game for a number of frames on one backend and returns frames per second.
function framesPerSecond(makeGame, frames) {
  const game = makeGame();
  game.start();
  const t0 = performance.now();
  for (let f = 0; f < frames; f++) game.tick();
  const ms = performance.now() - t0;
  return Math.round((frames / ms) * 1000);
}

// A stand-in for the canvas: it takes the draw calls and does nothing, and counts them.
function stubCtx() {
  return { fillRect() {}, fillText() {}, beginPath() {}, arc() {}, fill() {}, fillStyle: '', font: '', globalAlpha: 1 };
}

const KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter', 'Space'];

function makeVm(src, dialect) {
  return createGame(src, { dialect, seed: 1, ctx: stubCtx() }).game;
}

function makeJs(src, dialect) {
  const game = new Game({ seed: 1, ctx: stubCtx() });
  game.attach(loadJs(compileToJs(src, { dialect }), { O, getField, setField, MgError }, game));
  return game;
}

// Plays a game for a number of frames with the same scripted key presses and touches every time.
// Returns the frames per second, or 0 when the game stopped with an error.
function playFps(make, frames) {
  const game = make();
  game.start();
  let s = 12345;
  const t0 = performance.now();
  for (let f = 0; f < frames; f++) {
    if (f % 7 === 0) {
      s = (Math.imul(s, 1103515245) + 12345) >>> 0;
      game.press(KEYS[s % KEYS.length]);
    }
    if (f % 7 === 3) game.release(KEYS[s % KEYS.length]);
    if (f % 50 === 0) game.setPointer((f * 3) % 320, (f * 5) % 400, f % 100 === 0);
    try {
      game.tick();
    } catch {
      return 0;
    }
  }
  return Math.round((frames / (performance.now() - t0)) * 1000);
}

function medianOf(values) {
  const v = [...values].sort((a, b) => a - b);
  return v[Math.floor(v.length / 2)];
}

// Small programs that each lean on one thing a game does every frame.
const WORKLOADS = [
  ['list loop and hit()', `let xs = newList()
let i = 0
while i < 100 {
  push(xs, { x: i * 3, y: i * 2, w: 10, h: 10 })
  i = i + 1
}
let hits = 0
every frame {
  for b in xs {
    if hit(b.x, b.y, b.w, b.h, 150, 100, 20, 20) {
      hits = hits + 1
    }
  }
}
`],
  ['record fields', `let p = { x: 1, y: 2, vx: 3, vy: 4 }
every frame {
  let n = 0
  while n < 50 {
    p.x = p.x + p.vx
    p.y = p.y + p.vy
    if p.x > 1000 {
      p.x = 0
    }
    n = n + 1
  }
}
`],
  ['function calls', `fn fib(n) {
  if n < 2 {
    return n
  }
  return fib(n - 1) + fib(n - 2)
}
let r = 0
every frame {
  r = fib(12)
}
`],
  ['text joins and draw', `let score = 0
every frame {
  score = score + 1
  clear("#000000")
  let n = 0
  while n < 20 {
    text("Score " + score + " / " + n, 8, 10 + n * 18, "white")
    rect(n * 10, 5, 8, 8, "#ff0000")
    n = n + 1
  }
}
`],
  ['particles', `every frame {
  burst(160, 200, "#ffcc00", 20, 40)
}
`],
  ['sprite draw', `let s = sprite("aaaaaaaa\\na......a\\na.aaaa.a\\na.a..a.a\\na.a..a.a\\na.aaaa.a\\na......a\\naaaaaaaa", { a: "#ffffff" })
every frame {
  let n = 0
  while n < 10 {
    drawSprite(s, n * 20, 50, 2)
    n = n + 1
  }
}
`],
];

function fmt(ms) {
  return ms < 10 ? ms.toFixed(2) : ms.toFixed(1);
}

function main() {
  const files = exampleFiles();
  console.log(`Node ${process.version} on ${process.platform} ${process.arch}`);
  console.log(`Each time below is the median of ${REPEATS} runs on this machine.\n`);

  console.log('Reading and compiling each example (check = read + check; compile = to the VM program)');
  console.log('example'.padEnd(24) + 'size (KB)'.padStart(10) + 'check (ms)'.padStart(12) + 'compile (ms)'.padStart(14));
  for (const f of files) {
    const src = readFileSync(f.path, 'utf8');
    const checkMs = medianMs(() => check(src, { dialect: f.dialect }));
    const compileMs = medianMs(() => createGame(src, { dialect: f.dialect, seed: 1 }));
    console.log(f.name.padEnd(24) + (src.length / 1024).toFixed(1).padStart(10) + fmt(checkMs).padStart(12) + fmt(compileMs).padStart(14));
  }

  console.log('\nRunning a loop of 4,000 rounds (each round adds to a total, reads a list and does a modulo).');
  console.log('Each time includes building the game (compile and start), so it is not run time alone.');
  const vmPrint = runVm(LOOP_SRC, 'en');
  const jsPrint = runJs(LOOP_SRC, 'en');
  const same = JSON.stringify(vmPrint) === JSON.stringify(jsPrint);
  const vmMs = medianMs(() => runVm(LOOP_SRC, 'en'));
  const jsMs = medianMs(() => runJs(LOOP_SRC, 'en'));
  console.log(`VM (build and run):                ${fmt(vmMs)} ms, prints ${vmPrint.join(' ')}`);
  console.log(`JavaScript backend (build and run):  ${fmt(jsMs)} ms, prints ${jsPrint.join(' ')}`);
  console.log(`Both print the same: ${same ? 'yes' : 'NO'}`);

  console.log('\nFrames per second for the tile game with no key presses (60 is what the game needs).');
  console.log('The draw calls go to a stub host that does not paint pixels, so this is logic and drawing requests only.');
  const tile = readFileSync(join(EXAMPLES, 'tile-pick.mg'), 'utf8');
  const frames = 3600;
  const vmFps = framesPerSecond(() => createGame(tile, { dialect: 'en', seed: 1 }).game, frames);
  const jsFps = framesPerSecond(() => {
    const game = new Game({ seed: 1 });
    game.attach(loadJs(compileToJs(tile, { dialect: 'en' }), { O, getField, setField, MgError }, game));
    return game;
  }, frames);
  console.log(`VM:                  ${vmFps} frames per second, over ${frames} frames`);
  console.log(`JavaScript backend:  ${jsFps} frames per second, over ${frames} frames`);

  console.log('\nEvery example played for 3000 frames with scripted key presses and touches (frames per second, median of 5).');
  console.log('example'.padEnd(24) + 'VM'.padStart(10) + 'JS backend'.padStart(12));
  for (const f of files) {
    const src = readFileSync(f.path, 'utf8');
    const vm = medianOf(Array.from({ length: 5 }, () => playFps(() => makeVm(src, f.dialect), 3000)));
    const js = medianOf(Array.from({ length: 5 }, () => playFps(() => makeJs(src, f.dialect), 3000)));
    console.log(f.name.padEnd(24) + String(vm).padStart(10) + String(js).padStart(12));
  }

  console.log('\nSmall workloads, 3000 frames each (frames per second, median of 5). Each leans on one thing.');
  console.log('workload'.padEnd(24) + 'VM'.padStart(10) + 'JS backend'.padStart(12));
  for (const [name, src] of WORKLOADS) {
    const vm = medianOf(Array.from({ length: 5 }, () => playFps(() => makeVm(src, 'en'), 3000)));
    const js = medianOf(Array.from({ length: 5 }, () => playFps(() => makeJs(src, 'en'), 3000)));
    console.log(name.padEnd(24) + String(vm).padStart(10) + String(js).padStart(12));
  }
  console.log('\nThe browser and phone numbers are not measured here. Those need a test on the device itself.');
}

main();
