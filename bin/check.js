#!/usr/bin/env node
// Checks a Mirza file without running it. Prints friendly errors and warnings.
// Usage: node bin/check.js path/to/game.mg
import { readFileSync } from 'node:fs';
import { basename, extname, resolve as resolvePath } from 'node:path';
import { check, dialectFor } from '../src/mirza.js';

const USAGE = 'Kaise use karein: node bin/check.js game.mg (ya game.mgur)';
const file = process.argv[2];
if (file === '--help' || file === '-h') {
  console.log(USAGE);
  process.exit(0);
}
if (!file) {
  console.error(USAGE);
  process.exit(2);
}
const path = resolvePath(file);
let src;
try {
  src = readFileSync(path, 'utf8');
} catch {
  console.error(`Galti: file nahi mili: ${file}. Naam aur jagah check karein`);
  process.exit(2);
}
const result = check(src, { dialect: dialectFor(basename(path)) });
const ext = extname(path).toLowerCase();
const extWarning = ext === '.mg' || ext === '.mgur'
  ? []
  : [`file ka akhri hissa ".mg" (English) ya ".mgur" (Roman Urdu) hona chahiye. Ye file English maan kar check hui`];
const warnings = [...extWarning, ...result.warnings];
for (const e of result.errors) console.log(`Galti: ${e}`);
for (const w of warnings) console.log(`Nishan: ${w}`);
if (result.ok) console.log(`Theek hai. ${warnings.length} nishan.`);
process.exit(result.ok ? 0 : 1);
