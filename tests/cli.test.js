// The command-line tools: friendly messages instead of stack traces, and clear exit codes.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, assert } from './harness.js';

const here = dirname(fileURLToPath(import.meta.url));
const ROOT = join(here, '..');

function run(script, args) {
  const res = spawnSync(process.execPath, [join(ROOT, 'bin', script), ...args], { encoding: 'utf8' });
  return { status: res.status, out: res.stdout + res.stderr };
}

test('check: a missing file gives a friendly message, not a stack trace', () => {
  const res = run('check.js', ['no-such-game.mg']);
  assert.equal(res.status, 2);
  assert.ok(res.out.includes('Galti: file nahi mili: no-such-game.mg'), res.out);
  assert.ok(!res.out.includes('    at '), 'no stack trace');
});

test('run: a missing file gives a friendly message, not a stack trace', () => {
  const res = run('run.js', ['no-such-game.mg']);
  assert.equal(res.status, 2);
  assert.ok(res.out.includes('Galti: file nahi mili: no-such-game.mg'), res.out);
  assert.ok(!res.out.includes('    at '), 'no stack trace');
});

test('run: --frames must be a whole number, 0 or more', () => {
  const bad = run('run.js', ['examples/coins.mg', '--frames', 'abc']);
  assert.equal(bad.status, 2);
  assert.ok(bad.out.includes('Galti: --frames ke baad 0 ya us se bada poora number likhein'), bad.out);
  assert.equal(run('run.js', ['examples/coins.mg', '--frames', '2.5']).status, 2);
  assert.equal(run('run.js', ['examples/coins.mg', '--frames']).status, 2);
  const zero = run('run.js', ['examples/coins.mg', '--frames', '0']);
  assert.equal(zero.status, 0, zero.out);
  assert.ok(zero.out.includes('Ho gaya: 0 frames.'), zero.out);
});

test('run: --seed must be a whole number (negative is fine)', () => {
  const bad = run('run.js', ['examples/coins.mg', '--seed', 'abc']);
  assert.equal(bad.status, 2);
  assert.ok(bad.out.includes('Galti: --seed ke baad poora number likhein (aap ne "abc" likha)'), bad.out);
  assert.equal(run('run.js', ['examples/coins.mg', '--seed', '-3', '--frames', '1']).status, 0);
});

test('run: --press must look like NAME@FRAME', () => {
  const noFrame = run('run.js', ['examples/coins.mg', '--press', 'ArrowLeft']);
  assert.equal(noFrame.status, 2);
  assert.ok(noFrame.out.includes('Galti: --press ke baad NAAM@FRAME likhein, jaise ArrowLeft@30 (aap ne "ArrowLeft" likha)'), noFrame.out);
  assert.equal(run('run.js', ['examples/coins.mg', '--press']).status, 2);
  assert.equal(run('run.js', ['examples/coins.mg', '--press', 'ArrowLeft@x', '--frames', '1']).status, 2);
  assert.equal(run('run.js', ['examples/coins.mg', '--press', 'ArrowLeft@3', '--frames', '5']).status, 0);
});

test('check: a file that is not .mg or .mgur gets a warning, and a .mg file does not', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mirza-cli-'));
  const txt = join(dir, 'game.txt');
  writeFileSync(txt, 'print("hi")\n');
  const odd = run('check.js', [txt]);
  assert.equal(odd.status, 0, odd.out);
  assert.ok(odd.out.includes('Nishan: file ka akhri hissa ".mg" (English) ya ".mgur" (Roman Urdu) hona chahiye'), odd.out);
  assert.ok(odd.out.includes('Theek hai. 1 nishan.'), odd.out);
  const mg = join(dir, 'game.mg');
  writeFileSync(mg, 'print("hi")\n');
  const good = run('check.js', [mg]);
  assert.equal(good.status, 0, good.out);
  assert.ok(!good.out.includes('Nishan:'), good.out);
  assert.ok(good.out.includes('Theek hai. 0 nishan.'), good.out);
  rmSync(dir, { recursive: true, force: true });
});

test('check: --help explains the usage and exits 0; no file at all exits 2 with the same usage', () => {
  const help = run('check.js', ['--help']);
  assert.equal(help.status, 0);
  assert.ok(help.out.includes('Kaise use karein: node bin/check.js game.mg (ya game.mgur)'), help.out);
  const none = run('check.js', []);
  assert.equal(none.status, 2);
  assert.ok(none.out.includes('Kaise use karein: node bin/check.js game.mg (ya game.mgur)'), none.out);
});

test('run: --help explains the usage and exits 0', () => {
  const help = run('run.js', ['--help']);
  assert.equal(help.status, 0);
  assert.ok(help.out.includes('Kaise use karein: node bin/run.js game.mg [--frames 300] [--press ArrowLeft@30]'), help.out);
  assert.equal(run('run.js', ['-h']).status, 0);
  assert.equal(run('run.js', []).status, 2);
});

test('compile: a missing file gives a friendly message, and --help exits 0', () => {
  const missing = run('compile.js', ['no-such-game.mg']);
  assert.equal(missing.status, 2);
  assert.ok(missing.out.includes('Galti: file nahi mili: no-such-game.mg'), missing.out);
  assert.ok(!missing.out.includes('    at '), 'no stack trace');
  const help = run('compile.js', ['--help']);
  assert.equal(help.status, 0);
  assert.ok(help.out.includes('Kaise use karein: node bin/compile.js game.mg'), help.out);
});

test('export: a missing game file gives a friendly message, not a stack trace', () => {
  const res = run('export.js', ['no-such-game.mg']);
  assert.equal(res.status, 2);
  assert.ok(res.out.includes('Galti: file nahi mili: no-such-game.mg'), res.out);
  assert.ok(!res.out.includes('    at '), 'no stack trace');
});

test('portal-check: --help prints how to use it and exits 0', () => {
  const res = run('portal-check.js', ['--help']);
  assert.equal(res.status, 0);
  assert.ok(res.out.includes('Kaise use karein: node bin/portal-check.js game.html'), res.out);
  const short = run('portal-check.js', ['-h']);
  assert.equal(short.status, 0);
});

test('portal-check: an unknown option or a missing file gives a friendly message, not a stack trace', () => {
  const opt = run('portal-check.js', ['game.html', '--nope']);
  assert.equal(opt.status, 2);
  assert.ok(opt.out.includes('Option "--nope" samajh nahi aaya. Options dekhne ke liye --help likhein'), opt.out);
  assert.ok(!opt.out.includes('    at '), 'no stack trace');
  const missing = run('portal-check.js', ['no-such-game.html']);
  assert.equal(missing.status, 2);
  assert.ok(missing.out.includes('Galti: file nahi mili: no-such-game.html. Naam aur jagah check karein'), missing.out);
  assert.ok(!missing.out.includes('    at '), 'no stack trace');
});
