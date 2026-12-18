#!/usr/bin/env node
// Checks a Mirza export before you upload it anywhere. Nothing is uploaded or sent over the network.
// Usage: node bin/portal-check.js <game.html | game.zip> [--portal generic|itch|crazygames]
// Prints one PASS, WARN or FAIL line per check. Exit code 0 when there is no FAIL, 1 when there is one,
// 2 when the arguments or the file are wrong.
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { checkHtml, checkZip, summarize } from '../src/portalcheck.js';
import { PORTALS } from '../src/exporter.js';

const USAGE = 'Kaise use karein: node bin/portal-check.js game.html [--portal generic|itch|crazygames]';

function parseArgs(argv) {
  const args = { file: null, portal: null };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--portal') {
      args.portal = argv[i + 1];
      i += 1;
      if (args.portal === undefined) throw new Error('--portal needs a value: generic, itch or crazygames');
    } else if (a.startsWith('--')) {
      throw new Error(`Option "${a}" samajh nahi aaya. Options dekhne ke liye --help likhein`);
    } else if (args.file === null) {
      args.file = a;
    } else {
      throw new Error(`extra argument ${a}`);
    }
  }
  if (args.file === null) throw new Error('give the file to check: node bin/portal-check.js game.html');
  if (args.portal !== null && !(args.portal in PORTALS)) {
    throw new Error(`portal "${args.portal}" is not known; use generic, itch or crazygames`);
  }
  return args;
}

function main() {
  if (process.argv.includes('--help') || process.argv.includes('-h')) {
    console.log(USAGE);
    process.exit(0);
  }
  let args;
  try {
    args = parseArgs(process.argv.slice(2));
  } catch (err) {
    process.stderr.write(`${err.message}\n`);
    process.exit(2);
  }
  let buf;
  try {
    buf = readFileSync(args.file);
  } catch (err) {
    process.stderr.write(`Galti: file nahi mili: ${basename(args.file)}. Naam aur jagah check karein\n`);
    process.exit(2);
  }
  const isZip = args.file.toLowerCase().endsWith('.zip');
  const results = isZip
    ? checkZip(buf, { portal: args.portal })
    : checkHtml(buf.toString('utf8'), { size: buf.length, portal: args.portal });
  for (const r of results) {
    process.stdout.write(`${r.level}  ${r.text}\n`);
  }
  const s = summarize(results);
  process.stdout.write(`\n${basename(args.file)}: ${s.fails} FAIL, ${s.warns} WARN. ${s.ok ? 'Ready to check by hand; upload is still your decision.' : 'Fix the FAIL lines first.'}\n`);
  process.exit(s.ok ? 0 : 1);
}

main();
