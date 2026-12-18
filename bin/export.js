#!/usr/bin/env node
// Writes ONE self-contained HTML page for a Mirza game. The page runs with no internet and no
// other files: open it in a browser, or send the single file to someone.
// Usage: node bin/export.js game.mg [out] [--title "Snake"] [--portal generic|itch|crazygames] [--zip]
//   --portal itch or crazygames also writes a zip (index.html at the top), since those sites take zips.
//   --zip writes the page inside a zip with index.html at the top level, and the default name ends .zip.
// The dialect comes from the file name: .mgur is Urdu, anything else is English.
import { readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join, resolve as resolvePath } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSingleFile, PORTALS, RUNTIME_FILES } from '../src/exporter.js';
import { dialectFor } from '../src/mirza.js';
import { MgError } from '../src/errors.js';
import { makeZip } from '../src/zip.js';

const here = dirname(fileURLToPath(import.meta.url));
const ROOT = resolvePath(here, '..');

const USAGE = 'Kaise use karein: node bin/export.js game.mg [out] [--title "Naam"] [--portal generic|itch|crazygames] [--zip]';

// Splits the command line into positional words and the options that take a value or are flags.
function parseArgs(argv) {
  const positional = [];
  const opts = { title: null, portal: 'generic', zip: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--title' || a === '--portal') {
      const value = argv[i + 1];
      if (value === undefined || value.startsWith('--')) throw new Error(`${a} needs a value`);
      opts[a.slice(2)] = value;
      i += 1;
    } else if (a === '--zip') {
      opts.zip = true;
    } else if (a.startsWith('--')) {
      throw new Error(`unknown option ${a}`);
    } else {
      positional.push(a);
    }
  }
  return { positional, opts };
}

let parsed;
try {
  parsed = parseArgs(process.argv.slice(2));
} catch (err) {
  console.error(`${err.message}. ${USAGE}`);
  process.exit(2);
}
const { positional, opts } = parsed;
const file = positional[0];
if (!file) {
  console.error(USAGE);
  process.exit(2);
}
if (!Object.prototype.hasOwnProperty.call(PORTALS, opts.portal)) {
  console.error(`--portal ka naam galat hai: ${opts.portal}. Inmein se ek likhein: ${Object.keys(PORTALS).join(', ')}`);
  process.exit(2);
}
const title = opts.title || basename(file, extname(file));
const asZip = opts.zip || opts.portal === 'itch' || opts.portal === 'crazygames';
const base = basename(file, extname(file));
const outArg = positional[1];
const outPath = resolvePath(outArg || join(dirname(resolvePath(file)), `${base}.${asZip ? 'zip' : 'html'}`));

// The runtime lives in src/, except the on-screen controls which live in web/.
const moduleFiles = {};
for (const name of RUNTIME_FILES) {
  const dir = name === 'controls.js' ? join(ROOT, 'web') : join(ROOT, 'src');
  moduleFiles[name] = readFileSync(join(dir, name), 'utf8');
}

const srcPath = resolvePath(file);
let src;
try {
  src = readFileSync(srcPath, 'utf8');
} catch {
  console.error(`Galti: file nahi mili: ${file}. Naam aur jagah check karein`);
  process.exit(2);
}
try {
  const html = buildSingleFile({ src, dialect: dialectFor(basename(srcPath)), title, moduleFiles, portal: opts.portal });
  if (asZip) {
    writeFileSync(outPath, makeZip([{ name: 'index.html', data: html }]));
  } else {
    writeFileSync(outPath, html, 'utf8');
  }
  console.log(`Ho gaya: ${outPath}`);
} catch (err) {
  if (err instanceof MgError) {
    console.error(`Galti: ${err.format()}`);
    process.exit(1);
  }
  throw err;
}
