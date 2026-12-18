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
  console.log('\nThe browser and phone numbers are not measured here. Those need a test on the device itself.');
}

main();
