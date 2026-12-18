// Errors in Roman Urdu (.mgur) and English (.mg). The line and column are the same in both,
// English programs keep their English messages, and a message with no Roman Urdu text falls back to English.
import { test, assert } from './harness.js';
import { createGame, check } from '../src/mirza.js';
import { MgError } from '../src/errors.js';

// Runs a program (compile and start) and returns the error it raised, or null.
function runError(src, dialect) {
  try {
    createGame(src, { dialect, seed: 1 }).game.start();
    return null;
  } catch (e) {
    if (e instanceof MgError) return e;
    throw e;
  }
}

test('Roman Urdu: a name that is not defined is explained in Roman Urdu, with the line, column and a hint', () => {
  const res = check('rakho score = 1\nlikho(scor)\n', { dialect: 'ur' });
  assert.equal(res.ok, false);
  assert.match(res.errors[0], /"scor" pehle define nahi hua/);
  assert.match(res.errors[0], /\(line 2, column 7\)/);
  assert.match(res.errors[0], /\nKya aap ka matlab "score" tha\?/);
  assert.doesNotMatch(res.errors[0], /not defined|Did you mean/);
});

test('English: the same mistake keeps the English message and "Did you mean"', () => {
  const res = check('let score = 1\nprint(scor)\n', { dialect: 'en' });
  assert.equal(res.ok, false);
  assert.match(res.errors[0], /"scor" is not defined \(line 2, column 7\)/);
  assert.match(res.errors[0], /\nDid you mean "score"\?/);
});

test('Roman Urdu: a runtime error (list position) is in Roman Urdu with the line and column', () => {
  const err = runError('rakho xs = newList()\nlikho(at(xs, 3))\n', 'ur');
  assert.ok(err);
  assert.equal(err.lang, 'ur');
  assert.equal(err.line, 2);
  assert.equal(err.col, 7);
  assert.equal(err.format(), '"at" ki position 3 list se bahar hai (list ka size 0 hai) (line 2, column 7)');
});

test('English: the same runtime error keeps the English message and the same line and column', () => {
  const err = runError('let xs = newList()\nprint(at(xs, 3))\n', 'en');
  assert.ok(err);
  assert.equal(err.line, 2);
  assert.equal(err.col, 7);
  assert.equal(err.format(), '"at" position 3 is outside the list (its size is 0) (line 2, column 7)');
});

test('Roman Urdu: dividing by zero is explained in Roman Urdu', () => {
  const err = runError('rakho x = 1 / 0\n', 'ur');
  assert.ok(err);
  assert.equal(err.format(), 'Zero se divide nahi ho sakta (line 1, column 13)');
});

test('Roman Urdu: a condition that is not yes or no is explained in Roman Urdu', () => {
  const err = runError('agar 5 {\n  likho(1)\n}\n', 'ur');
  assert.ok(err);
  assert.match(err.format(), /^Yahan sach ya jhoot chahiye, lekin number 5 mila/);
  assert.match(err.format(), /\(line 1, column 6\)$/);
});

test('Roman Urdu: a text that is not closed is explained in Roman Urdu, at the same column as English', () => {
  const ur = runError('rakho s = "abc', 'ur');
  const en = runError('let s = "abc', 'en');
  assert.match(ur.format(), /^Ye text band nahi hua\. Iske aakhir mein " lagayein \(line 1, column 11\)$/);
  assert.match(en.format(), /^This text is not closed\. Add a " at its end \(line 1, column 9\)$/);
});

test('Roman Urdu: a missing "}" is explained in Roman Urdu, and English keeps its message', () => {
  const ur = runError('agar sach {\n  likho(1)\n', 'ur');
  const en = runError('if true {\n  print(1)\n', 'en');
  assert.match(ur.format(), /^Ye block band nahi hua\. Aakhri line ke baad "}" likhein/);
  assert.match(en.format(), /^This block is not closed\. Add a "}" after its last line/);
  assert.equal(ur.line, en.line);
});

test('Roman Urdu: a wrong number of values for a fn is explained in Roman Urdu', () => {
  const ur = runError('kaam f(a) { wapas a }\nlikho(f(1, 2))\n', 'ur');
  const en = runError('fn f(a) { return a }\nprint(f(1, 2))\n', 'en');
  assert.match(ur.format(), /^"f" ko 1 value chahiye, lekin aapne 2 di \(line 2, column 7\)$/);
  assert.equal(en.format(), '"f" needs 1 value(s), but you gave 2 (line 2, column 7)');
});

test('Roman Urdu: a record field that does not exist is explained in Roman Urdu, with the list of fields', () => {
  const ur = runError('rakho p = { x: 1 }\nlikho(p.yy)\n', 'ur');
  assert.match(ur.format(), /^Is record mein field "yy" nahi hai\. Iske fields hain: x \(line 2, column 9\)$/);
});

test('warnings for unused names are in Roman Urdu in a .mgur check and in English in a .mg check', () => {
  const ur = check('rakho a = 1\n', { dialect: 'ur' });
  const en = check('let a = 1\n', { dialect: 'en' });
  assert.deepEqual(ur.warnings, ['"a" set kiya gaya hai, lekin kabhi use nahi hua (line 1)']);
  assert.deepEqual(en.warnings, ['"a" is set but never used (line 1)']);
});

test('a message with no Roman Urdu text falls back to English, even in a .mgur program', () => {
  const plain = new MgError('Plain English only', { line: 4, col: 2 });
  assert.equal(plain.format('ur'), 'Plain English only (line 4, column 2)');
  assert.equal(plain.format('en'), 'Plain English only (line 4, column 2)');
});

test('format() picks the language from the argument, or from the error when no argument is given', () => {
  const err = new MgError({ en: 'English text', ur: 'Roman Urdu text' }, { line: 1, col: 1, hint: 'score' });
  assert.equal(err.format('en'), 'English text (line 1, column 1)\nDid you mean "score"?');
  assert.equal(err.format('ur'), 'Roman Urdu text (line 1, column 1)\nKya aap ka matlab "score" tha?');
  err.lang = 'ur';
  assert.equal(err.format(), 'Roman Urdu text (line 1, column 1)\nKya aap ka matlab "score" tha?');
});

test('the same program with the same mistake fails at the same line and column in both dialects', () => {
  const pairs = [
    ['let a = 1\nprint(a / 0)\n', 'rakho a = 1\nlikho(a / 0)\n'],
    ['let xs = newList()\n\nprint(at(xs, 9))\n', 'rakho xs = newList()\n\nlikho(at(xs, 9))\n'],
  ];
  for (const [en, ur] of pairs) {
    const e1 = runError(en, 'en');
    const e2 = runError(ur, 'ur');
    assert.ok(e1 && e2);
    assert.equal(e2.line, e1.line);
    assert.equal(e2.col, e1.col);
  }
});
