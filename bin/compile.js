#!/usr/bin/env node
// Shows what the compiler made from a Mirza file: names, functions, handlers and step counts.
// Usage: node bin/compile.js game.mg
import { readFileSync } from 'node:fs';
import { basename, resolve as resolvePath } from 'node:path';
import { compileSource, dialectFor } from '../src/mirza.js';
import { MgError } from '../src/errors.js';

const file = process.argv[2];
if (!file) {
  console.error('Kaise use karein: node bin/compile.js game.mg');
  process.exit(2);
}
const path = resolvePath(file);
try {
  const prog = compileSource(readFileSync(path, 'utf8'), { dialect: dialectFor(basename(path)) });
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
