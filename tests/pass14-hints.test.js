// Pass 14 hint tests: common words from other languages get a friendly message, in English and Roman Urdu.
import { test, assert } from './harness.js';
import { check } from '../src/mirza.js';

function errorFor(src, dialect = 'en') {
  const res = check(src, { dialect });
  assert.equal(res.ok, false, 'the program must be refused');
  return res.errors[0];
}

test('hint: "class" points to a record and fn, in both languages', () => {
  assert.match(errorFor('class Ship { }\n'), /Mirza has no "class"\. To group values, use a record like \{ x: 0, y: 0 \}/);
  assert.match(errorFor('class Ship { }\n', 'ur'), /Mirza mein "class" nahi hota\. Values ek saath rakhne ke liye record likhein/);
});
