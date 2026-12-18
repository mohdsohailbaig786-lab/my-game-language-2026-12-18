#!/usr/bin/env node
// Shows what the compiler made from a Mirza file: names, functions, handlers and step counts.
// Usage: node bin/compile.js game.mg
import { readFileSync } from 'node:fs';
import { basename, resolve as resolvePath } from 'node:path';
import { compileSource, dialectFor } from '../src/mirza.js';
import { MgError } from '../src/errors.js';

const USAGE = 'Kaise use karein: node bin/compile.js game.mg';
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
try {
  const prog = compileSource(src, { dialect: dialectFor(basename(path)) });
  const steps = (chunk) => chunk.code.length / 3;
  console.log(`Global names: ${prog.globalNames.join(', ') || '(none)'}`);
  console.log(`Main steps: ${steps(prog.main)}`);
  for (const f of prog.fns) console.log(`fn ${f.name} (${f.arity} values): ${steps(f)} steps`);
  for (const h of prog.handlers) {
    console.log(`when ${h.kind}${h.key ? ` "${h.key}"` : ''}: ${steps(h)} steps`);
  }
  console.log(`Game functions used: ${prog.hosts.join(', ') || '(none)'}`);
} catch (err) {
  if (err instanceof MgError) {
    console.error(`Galti: ${err.format()}`);
    process.exit(1);
  }
  throw err;
}
