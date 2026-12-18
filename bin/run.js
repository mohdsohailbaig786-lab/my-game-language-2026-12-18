#!/usr/bin/env node
// Runs a Mirza game headless (no window) for a number of frames and prints what print() says.
// Usage: node bin/run.js game.mg [--frames 300] [--press ArrowLeft@30] [--seed 7]
// --press NAME@FRAME taps a key on that frame. You can repeat it.
import { readFileSync } from 'node:fs';
import { basename, resolve as resolvePath } from 'node:path';
import { createGame, dialectFor } from '../src/mirza.js';
import { MgError } from '../src/errors.js';

const args = process.argv.slice(2);
const USAGE = 'Kaise use karein: node bin/run.js game.mg [--frames 300] [--press ArrowLeft@30]';
if (args.includes('--help') || args.includes('-h')) {
  console.log(USAGE);
  process.exit(0);
}
const file = args.find((a) => !a.startsWith('--'));
if (!file) {
  console.error(USAGE);
  process.exit(2);
}
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};
// A number option must be a whole number, at least min. Anything else stops with a friendly message.
const whole = (name, value, min = -Infinity) => {
  const n = Number(value);
  if (value === undefined || value.trim() === '' || !Number.isInteger(n) || n < min) {
    const need = min >= 0 ? `${min} ya us se bada poora number` : 'poora number';
    console.error(`Galti: --${name} ke baad ${need} likhein (aap ne "${value ?? ''}" likha)`);
    process.exit(2);
  }
  return n;
};
const frames = whole('frames', opt('frames', '300'), 0);
const seed = whole('seed', opt('seed', '1'));
const presses = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--press') {
    const spec = args[i + 1] ?? '';
    const m = /^([^@]+)@(\d+)$/.exec(spec);
    if (!m) {
      console.error(`Galti: --press ke baad NAAM@FRAME likhein, jaise ArrowLeft@30 (aap ne "${spec}" likha)`);
      process.exit(2);
    }
    presses.push({ name: m[1], at: Number(m[2]) });
  }
}

const path = resolvePath(file);
let src;
try {
  src = readFileSync(path, 'utf8');
} catch {
  console.error(`Galti: file nahi mili: ${file}. Naam aur jagah check karein`);
  process.exit(2);
}
try {
  const { game } = createGame(src, {
    dialect: dialectFor(basename(path)),
    seed,
    onPrint: (line) => console.log(line),
  });
  game.start();
  for (let f = 0; f < frames; f++) {
    for (const p of presses.filter((p) => p.at === f)) game.press(p.name);
    game.tick();
    for (const p of presses.filter((p) => p.at === f)) game.release(p.name);
  }
  console.log(`Ho gaya: ${frames} frames.`);
} catch (err) {
  if (err instanceof MgError) {
    console.error(`Galti: ${err.format()}`);
    process.exit(1);
  }
  throw err;
}
