#!/usr/bin/env node
// Checks a Mirza file without running it. Prints friendly errors and warnings.
// Usage: node bin/check.js path/to/game.mg
import { readFileSync } from 'node:fs';
import { basename, resolve as resolvePath } from 'node:path';
import { check, dialectFor } from '../src/mirza.js';

const file = process.argv[2];
if (!file) {
  console.error('Kaise use karein: node bin/check.js game.mg');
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
for (const e of result.errors) console.log(`Galti: ${e}`);
for (const w of result.warnings) console.log(`Nishan: ${w}`);
if (result.ok) console.log(`Theek hai. ${result.warnings.length} nishan.`);
process.exit(result.ok ? 0 : 1);
