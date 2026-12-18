// Friendly error tests: runtime errors carry a line and a column, in both dialects.
import { test, assert } from './harness.js';
import { createGame } from '../src/mirza.js';
import { MgError } from '../src/errors.js';

// Runs a program to its first frame and returns the error it throws (or null).
function failure(src, dialect = 'en') {
  try {
    const made = createGame(src, { dialect, onPrint: () => {} });
    made.game.start();
    return null;
  } catch (e) {
    return e;
  }
}

test('a bad list position points at the function name, with line and column', () => {
  const e = failure('let xs = newList()\nprint(at(xs, 3))');
  assert.ok(e instanceof MgError);
  assert.equal(e.line, 2);
  assert.equal(e.col, 7);
  assert.ok(e.format().endsWith('(line 2, column 7)'), e.format());
});

test('the column is for the call on that line, not the last argument', () => {
  const e = failure('let xs = newList()\n  push(xs, 1)\n  print(at(xs, 0) + at(xs, 2))');
  assert.equal(e.line, 3);
  assert.equal(e.col, 21, 'the second at, not the first one');
});

test('an error inside a function points at the failing call inside it', () => {
  const e = failure('fn f(n) {\n  return at(newList(), n)\n}\nprint(f(1))');
  assert.equal(e.line, 2);
  assert.equal(e.col, 10);
});

test('a wrong number of values in a game call gives the line and column', () => {
  const e = failure('print(hit(1, 2))');
  assert.equal(e.line, 1);
  assert.equal(e.col, 7);
  assert.match(e.message, /"hit" needs 8/);
});

test('Roman Urdu runtime errors also carry the line and column', () => {
  const e = failure('rakho xs = newList()\nlikho(at(xs, 9))', 'ur');
  assert.equal(e.line, 2);
  assert.equal(e.col, 7);
});

test('a loop over a non-list points at the for word', () => {
  const e = failure('let t = 0\nfor x in 5 {\n  print(x)\n}');
  assert.equal(e.line, 2);
  assert.equal(e.col, 1);
  assert.match(e.message, /needs a list/);
});

test('the Roman Urdu for loop error points at dohrao', () => {
  const e = failure('rakho t = 0\ndohrao x mein 5 {\n  likho(x)\n}', 'ur');
  assert.equal(e.line, 2);
  assert.equal(e.col, 1);
});
