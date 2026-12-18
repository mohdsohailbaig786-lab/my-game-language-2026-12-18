#!/usr/bin/env node
// Writes ONE self-contained HTML page for a Mirza game. The page runs with no internet and no
// other files: open it in a browser, or send the single file to someone.
// Usage: node bin/export.js game.mg [out.html] [--title "Snake"]
// The dialect comes from the file name: .mgur is Urdu, anything else is English.
import { readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join, resolve as resolvePath } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSingleFile, RUNTIME_FILES } from '../src/exporter.js';
import { dialectFor } from '../src/mirza.js';
import { MgError } from '../src/errors.js';

const here = dirname(fileURLToPath(import.meta.url));
const ROOT = resolvePath(here, '..');

const args = process.argv.slice(2);
const file = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--title');
if (!file) {
  console.error('Kaise use karein: node bin/export.js game.mg [out.html] [--title "Naam"]');
  process.exit(2);
}
const titleAt = args.indexOf('--title');
const title = titleAt >= 0 && args[titleAt + 1] ? args[titleAt + 1] : basename(file, extname(file));
const outArg = args.find((a, i) => i > 0 && !a.startsWith('--') && a !== file && args[i - 1] !== '--title');
const outPath = resolvePath(outArg || join(dirname(resolvePath(file)), `${basename(file, extname(file))}.html`));

// The runtime lives in src/, except the on-screen controls which live in web/.
const moduleFiles = {};
for (const name of RUNTIME_FILES) {
  const dir = name === 'controls.js' ? join(ROOT, 'web') : join(ROOT, 'src');
  moduleFiles[name] = readFileSync(join(dir, name), 'utf8');
}

const srcPath = resolvePath(file);
const src = readFileSync(srcPath, 'utf8');
try {
  const html = buildSingleFile({ src, dialect: dialectFor(basename(srcPath)), title, moduleFiles });
  writeFileSync(outPath, html, 'utf8');
  console.log(`Ho gaya: ${outPath}`);
} catch (err) {
  if (err instanceof MgError) {
    console.error(`Galti: ${err.format()}`);
    process.exit(1);
  }
  throw err;
}
