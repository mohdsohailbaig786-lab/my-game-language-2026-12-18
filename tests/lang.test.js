import { test, assert } from './harness.js';
import { lex } from '../src/lexer.js';
import { check, createGame, globalsOf, dialectFor, compileSource } from '../src/mirza.js';
import { MgError } from '../src/errors.js';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const example = (p) => readFileSync(join(here, '..', 'examples', p), 'utf8');

// Runs a small program and returns what print() said.
function printed(src, dialect = 'en') {
  const out = [];
  const { game } = createGame(src, { dialect, onPrint: (l) => out.push(l) });
  game.start();
  return out;
}

test('lexer reads English and Roman Urdu words the same way', () => {
  const en = lex('let x = 1', 'en').map((t) => t.value);
  const ur = lex('rakho x = 1', 'ur').map((t) => t.value);
  assert.deepEqual(en, ur);
});

test('lexer reports line and column for a bad character', () => {
  assert.throws(() => lex('let x = 1\n  @', 'en'), (e) => e instanceof MgError && e.line === 2 && e.col === 3);
});

test('!= works and ! on its own gives a friendly hint', () => {
  assert.deepEqual(printed('if 1 != 2 { print("yes") }'), ['yes']);
  assert.throws(() => lex('if a ! b', 'en'), /Use the word "not"/);
});

test('arithmetic follows precedence', () => {
  assert.deepEqual(printed('print(1 + 2 * 3)\nprint((1 + 2) * 3)\nprint(-2 * 3)\nprint(7 % 4)'), ['7', '9', '-6', '3']);
});

test('text joins with a number', () => {
  assert.deepEqual(printed('print("a" + 1)'), ['a1']);
});

test('recursion works: fib(10) is 55', () => {
  const src = 'fn fib(n) {\n  if n < 2 { return n }\n  return fib(n - 1) + fib(n - 2)\n}\nprint(fib(10))';
  assert.deepEqual(printed(src), ['55']);
});

test('while loop counts and stops', () => {
  assert.deepEqual(printed('let i = 0\nlet total = 0\nwhile i < 5 {\n  total = total + i\n  i = i + 1\n}\nprint(total)'), ['10']);
});

test('and / or short-circuit: the right side does not run when not needed', () => {
  const src = [
    'fn boom() {',
    '  print("ran")',
    '  return true',
    '}',
    'if false and boom() { print("no") }',
    'if true or boom() { print("yes") }',
  ].join('\n');
  assert.deepEqual(printed(src), ['yes']);
});

test('a condition must be yes or no, not a number', () => {
  const { game } = createGame('if 5 { print(1) }', {});
  assert.throws(() => game.start(), (e) => e instanceof MgError && e.line === 1 && /yes or no/.test(e.message));
});

test('division by zero gives a friendly error', () => {
  const { game } = createGame('print(1 / 0)', {});
  assert.throws(() => game.start(), /Cannot divide by zero/);
});

test('an unknown name gets a "Did you mean" hint', () => {
  const r = check('let score = 1\nprint(scroe)');
  assert.equal(r.ok, false);
  assert.match(r.errors[0], /Did you mean "score"\?/);
  assert.match(r.errors[0], /line 2/);
});

test('an unused variable is a warning, not an error', () => {
  const r = check('let unused = 3\nprint(1)');
  assert.equal(r.ok, true);
  assert.match(r.warnings[0], /"unused" is set but never used \(line 1\)/);
});

test('a name starting with _ is not warned about', () => {
  assert.deepEqual(check('let _spare = 3\nprint(1)').warnings, []);
});

test('an unclosed block gives a clear message', () => {
  const r = check('if true {\n  print(1)\n');
  assert.equal(r.ok, false);
  assert.match(r.errors[0], /not closed/);
});

test('a while true loop stops with the friendly budget message', () => {
  const { game } = createGame('while true {\n}', {});
  assert.throws(() => game.start(), /runs too long/);
});

test('return outside a fn is refused', () => {
  assert.equal(check('return 1').ok, false);
});

test('wrong number of values for a game function is refused', () => {
  const r = check('rect(1, 2)');
  assert.equal(r.ok, false);
  assert.match(r.errors[0], /needs 5 value\(s\), but you gave 2/);
});

test('the Roman Urdu dialect runs the same program', () => {
  const ur = 'rakho x = 2\nkaam sau(n) {\n  wapas n * 50\n}\nagar x == 2 {\n  likho(sau(x))\n}';
  assert.deepEqual(printed(ur, 'ur'), ['100']);
});

test('dialectFor picks the dialect from the file name', () => {
  assert.equal(dialectFor('a.mg'), 'en');
  assert.equal(dialectFor('a.MGUR'), 'ur');
  assert.equal(dialectFor('noext'), 'en');
});

test('the example games all check with no errors', () => {
  for (const [file, dialect] of [['snake.mg', 'en'], ['catch.mg', 'en'], ['ur/catch.mgur', 'ur']]) {
    const r = check(example(file), { dialect });
    assert.equal(r.ok, true, `${file}: ${r.errors.join('; ')}`);
  }
});

test('the English and Roman Urdu catch games behave the same', () => {
  const en = createGame(example('catch.mg'), { dialect: 'en', seed: 9 });
  const ur = createGame(example('ur/catch.mgur'), { dialect: 'ur', seed: 9 });
  en.game.start();
  ur.game.start();
  for (let f = 0; f < 900; f++) {
    en.game.tick();
    ur.game.tick();
  }
  assert.deepEqual(Object.values(globalsOf(en.vm)), Object.values(globalsOf(ur.vm)));
});

test('compileSource returns the warnings list for the editor', () => {
  const prog = compileSource('let a = 1\nprint(2)', { dialect: 'en' });
  assert.equal(prog.warnings.length, 1);
});
