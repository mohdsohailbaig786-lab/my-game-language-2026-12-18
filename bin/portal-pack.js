#!/usr/bin/env node
// Builds the portal-ready zips and the store-text drafts for the example games.
// Writes exports/portal/<slug>.zip (index.html at the top, generic profile) and
// exports/portal/<slug>-store-text.txt. Nothing is uploaded. Run: node bin/portal-pack.js
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve as resolvePath } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSingleFile, RUNTIME_FILES } from '../src/exporter.js';
import { dialectFor } from '../src/mirza.js';
import { makeZip, readZip } from '../src/zip.js';
import { checkZip, summarize } from '../src/portalcheck.js';
import { GAMES, storeText } from '../src/storetext.js';

const ROOT = resolvePath(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'exports', 'portal');

export function moduleFiles() {
  const out = {};
  for (const name of RUNTIME_FILES) {
    const dir = name === 'controls.js' ? join(ROOT, 'web') : join(ROOT, 'src');
    out[name] = readFileSync(join(dir, name), 'utf8');
  }
  return out;
}

// The one page for a game, exactly as bin/export.js builds it with the generic profile.
export function pageFor(game, mods = moduleFiles()) {
  const src = readFileSync(join(ROOT, 'examples', game.file), 'utf8');
  return buildSingleFile({ src, dialect: dialectFor(game.file), title: game.title, moduleFiles: mods, portal: 'generic' });
}

function main() {
  mkdirSync(OUT, { recursive: true });
  const mods = moduleFiles();
  let bad = false;
  for (const game of GAMES) {
    const html = pageFor(game, mods);
    const zip = makeZip([{ name: 'index.html', data: html }]);
    const zipPath = join(OUT, `${game.slug}.zip`);
    writeFileSync(zipPath, zip);
    writeFileSync(join(OUT, `${game.slug}-store-text.txt`), storeText(game), 'utf8');
    // Read the zip back and check it, so a bad pack is caught here and not on the site.
    const back = readZip(readFileSync(zipPath)).get('index.html').toString('utf8');
    const results = checkZip(readFileSync(zipPath));
    const s = summarize(results);
    if (back !== html || !s.ok) bad = true;
    console.log(`${game.slug}: ${back === html ? 'zip matches the page' : 'zip DOES NOT match the page'}, ${s.fails} FAIL, ${s.warns} WARN`);
  }
  if (bad) {
    console.error('Pack check failed. Fix the FAIL lines before using these zips.');
    process.exit(1);
  }
}

if (process.argv[1] && resolvePath(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
