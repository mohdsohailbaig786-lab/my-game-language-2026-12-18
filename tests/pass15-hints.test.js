// Pass 15 hints: names from other languages (random, alert, Date, document, window, require) get the Mirza way.
import { test, assert } from './harness.js';
import { check } from '../src/mirza.js';

function errorFor(src, dialect = 'en') {
  const res = check(src, { dialect });
  assert.equal(res.ok, false, 'the program must be refused');
  return res.errors[0];
}

test('hint: "random" points to rand() and randInt(lo, hi)', () => {
  assert.match(errorFor('print(random())\n'), /Mirza has no "random"\. For a number from 0 up to 1 use rand\(\)/);
  assert.match(errorFor('print(random())\n', 'ur'), /Mirza mein "random" nahi hai\. 0 se 1 tak number ke liye rand\(\)/);
});

test('hint: "alert" points to print and text', () => {
  assert.match(errorFor('alert("hi")\n'), /Mirza has no "alert"\. To show a message, use print\(value\)/);
  assert.match(errorFor('alert("hi")\n', 'ur'), /Mirza mein "alert" nahi hai\. Message dikhane ke liye print\(value\)/);
});

test('hint: "Date" and "window" and "document" and "require" each give a Mirza way', () => {
  assert.match(errorFor('let t = Date()\n'), /Mirza has no "Date"\. To count time, use frameCount\(\)/);
  assert.match(errorFor('let w = window\n'), /Mirza has no "window"\. The game screen is 320 x 400/);
  assert.match(errorFor('let d = document\n'), /Mirza has no "document"\. Draw with rect, circle, text or drawSprite/);
  assert.match(errorFor('let m = require("x")\n'), /Mirza has no "require" and no imports\. A game is one file/);
  assert.match(errorFor('rakho m = require("x")\n', 'ur'), /Mirza mein "require" nahi hota aur import bhi nahi hote/);
});

test('hint: a variable named window or random still works, because only undefined names get the hint', () => {
  assert.equal(check('let window = 3\nlet random = window + 1\nprint(random)\n', { dialect: 'en' }).ok, true);
});
