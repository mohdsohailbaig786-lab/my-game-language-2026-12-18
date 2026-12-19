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

test('hint: "import" and "export" say a game is one file', () => {
  assert.match(errorFor('import "lib"\n'), /Mirza has no "import"\. A game is one file/);
  assert.match(errorFor('export fn f() { }\n'), /Mirza has no "export"/);
  assert.match(errorFor('import "lib"\n', 'ur'), /Mirza mein "import" nahi hota\. Game ek hi file/);
});

test('hint: "try", "catch" and "throw" get the if-check advice', () => {
  assert.match(errorFor('try { }\n'), /Mirza has no "try"\. Check the value with if first/);
  assert.match(errorFor('catch { }\n'), /Mirza has no "catch"/);
  assert.match(errorFor('throw "bad"\n'), /Mirza has no "throw"\. To stop with a message/);
  assert.match(errorFor('throw "bad"\n', 'ur'), /Mirza mein "throw" nahi hota/);
});

test('hint: "new" says to use newList() or a record', () => {
  assert.match(errorFor('let o = new list()\n'), /Mirza has no "new"\. To make an empty list use newList\(\)/);
  assert.match(errorFor('rakho o = new list()\n', 'ur'), /Mirza mein "new" nahi hota\. Khali list ke liye newList\(\)/);
});

test('hint: "this" says to pass the values to a fn', () => {
  assert.match(errorFor('print(this)\n'), /Mirza has no "this"\. Give a fn the values it needs/);
  assert.match(errorFor('likho(this)\n', 'ur'), /Mirza mein "this" nahi hota/);
});

test('hint: "do" and "async" are not Mirza words', () => {
  assert.match(errorFor('do { }\n'), /Mirza has no "do"\. Use "for item in list/);
  assert.match(errorFor('async { }\n'), /Mirza has no "async"\. Every step runs in order/);
  assert.match(errorFor('async { }\n', 'ur'), /Mirza mein "async" nahi hota/);
});

test('hint: "!==" says to use "!="', () => {
  assert.match(errorFor('if a !== b { }\n'), /Mirza has no "!=="\. To say not equal, use "!="/);
  assert.match(errorFor('agar a !== b { }\n', 'ur'), /Mirza mein "!==" nahi hota/);
});

test('hint: an unnamed fn asks for a name', () => {
  assert.match(errorFor('let f = fn(a) { return a }\n'), /A fn needs a name here/);
  assert.match(errorFor('rakho f = kaam(a) { wapas a }\n', 'ur'), /Yahan fn ka naam zaroori hai/);
});

test('hint: a C-style for header gets the for-in advice', () => {
  assert.match(errorFor('for (let i = 0; i < 3; i++) { print(i) }\n'), /Mirza has no "\( ; ; \)" loop\. Use: for item in list/);
  assert.match(errorFor('dohrao (rakho i = 0; i < 3; i++) { likho(i) }\n', 'ur'), /Mirza mein "\( ; ; \)" wala loop nahi hota/);
});

test('hint: "typeof" is not a Mirza word, in a call too', () => {
  assert.match(errorFor('print(typeof 3)\n'), /Mirza has no "typeof"\. Values are numbers/);
  assert.match(errorFor('likho(typeof(3))\n', 'ur'), /Mirza mein "typeof" nahi hota/);
});

test('hint: "new" also stops a call like print(new Date())', () => {
  assert.match(errorFor('print(new Date())\n'), /Mirza has no "new"\. To make an empty list use newList\(\)/);
  assert.match(errorFor('likho(new Date())\n', 'ur'), /Mirza mein "new" nahi hota/);
});

test('hint: "Object", "JSON" and "Array" are not Mirza words', () => {
  assert.match(errorFor('print(Object.keys(o))\n'), /Mirza has no "Object"\. Keep values in a record/);
  assert.match(errorFor('print(JSON.stringify(o))\n'), /Mirza has no "JSON"\. To make text from a value/);
  assert.match(errorFor('print(Array.isArray(l))\n', 'en'), /Mirza has no "Array"\. Make a list with newList/);
  assert.match(errorFor('likho(Object.keys(o))\n', 'ur'), /Mirza mein "Object" nahi hota/);
});

test('hint: "parseInt" and "parseFloat" point to toNumber', () => {
  assert.match(errorFor('print(parseInt("4"))\n'), /Mirza has no "parseInt"\. To turn number text into a number, use toNumber/);
  assert.match(errorFor('print(parseFloat("4.5"))\n'), /Mirza has no "parseFloat"/);
  assert.match(errorFor('likho(parseInt("4"))\n', 'ur'), /Mirza mein "parseInt" nahi hota/);
});

test('hint: "String" points to toText', () => {
  assert.match(errorFor('print(String(3))\n'), /Mirza has no "String"\. To turn a value into text, use toText/);
  assert.match(errorFor('likho(String(3))\n', 'ur'), /Mirza mein "String" nahi hota/);
});

test('hint: "setTimeout" points to timerSet and timerDone', () => {
  assert.match(errorFor('setTimeout(10)\n'), /Mirza has no "setTimeout"\. To count frames, use timerSet/);
  assert.match(errorFor('likho(setTimeout(10))\n', 'ur'), /Mirza mein "setTimeout" nahi hota/);
});
