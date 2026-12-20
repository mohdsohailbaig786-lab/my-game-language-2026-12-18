// Pass 15 built-ins: each new one runs on the VM and on the JavaScript backend, and both must print the same.
import { test, assert } from './harness.js';
import { createGame } from '../src/mirza.js';
import { compileToJs } from '../src/jsbackend.js';
import { loadJs } from '../src/jsload.js';
import { O, getField, setField } from '../src/ops.js';
import { MgError } from '../src/errors.js';
import { Game } from '../src/game.js';

function printedBoth(src, dialect = 'en') {
  const vmOut = [];
  const { game } = createGame(src, { dialect, seed: 7, onPrint: (l) => vmOut.push(l) });
  game.start();

  const jsOut = [];
  const jsGame = new Game({ seed: 7, onPrint: (l) => jsOut.push(l) });
  const backend = loadJs(compileToJs(src, { dialect }), { O, getField, setField, MgError }, jsGame);
  jsGame.attach(backend);
  jsGame.start();

  assert.deepEqual(jsOut, vmOut, 'the JavaScript backend prints the same as the VM');
  return vmOut;
}

// The friendly error a program stops with (both runs must stop the same way).
function errorOf(src, dialect = 'en') {
  try {
    printedBoth(src, dialect);
  } catch (err) {
    if (err instanceof MgError) return err.format();
    throw err;
  }
  throw new Error('the program did not stop with an error');
}

test('built-in replaceText changes every place, and prints the same on both backends', () => {
  assert.deepEqual(printedBoth('print(replaceText("a-b-c", "-", "+"))\nprint(replaceText("aaa", "a", ""))\n'), ['a+b+c', '']);
});

test('replaceText with an empty old text stops with a friendly message in both languages', () => {
  assert.match(errorOf('print(replaceText("abc", "", "x"))\n'), /"replaceText" needs some text to replace, but the first part is empty/);
  assert.match(errorOf('print(replaceText("abc", "", "x"))\n', 'ur'), /"replaceText" ko woh text chahiye jo badalna hai/);
});

test('built-in containsText says yes or no, the same on both backends', () => {
  assert.deepEqual(printedBoth('print(containsText("hello", "ell"))\nprint(containsText("hello", "xyz"))\n'), ['true', 'false']);
});

test('built-in tan gives the tangent of an angle, the same on both backends', () => {
  assert.deepEqual(printedBoth('print(tan(0))\nprint(round(tan(0.7853981633974483) * 1000))\n'), ['0', '1000']);
});

test('built-in randFloat stays inside its range and matches on both backends', () => {
  const lines = printedBoth('for i in range(0, 20) {\n  print(randFloat(2, 3) >= 2 and randFloat(2, 3) <= 3)\n}\n');
  assert.equal(lines.length, 20);
  assert.ok(lines.every((l) => l === 'true'));
});

test('randFloat with the bigger number first stops with a friendly message in both languages', () => {
  assert.match(errorOf('print(randFloat(5, 1))\n'), /"randFloat" needs the smaller number first/);
  assert.match(errorOf('print(randFloat(5, 1))\n', 'ur'), /"randFloat" ko pehle chhota number chahiye/);
});

test('built-in copyList makes a separate list that does not change the first one', () => {
  assert.deepEqual(printedBoth('let a = newList()\npush(a, 1)\nlet b = copyList(a)\npush(b, 2)\nprint(size(a))\nprint(size(b))\n'), ['1', '2']);
});

test('built-in insertAt puts a value in the middle and at the end, the same on both backends', () => {
  assert.deepEqual(printedBoth('let l = newList()\npush(l, 1)\npush(l, 3)\ninsertAt(l, 1, 2)\ninsertAt(l, 3, 4)\nprint(join(l, "-"))\n'), ['1-2-3-4']);
});

test('insertAt outside the list stops with a friendly message in both languages', () => {
  assert.match(errorOf('let l = newList()\ninsertAt(l, 2, 9)\n'), /"insertAt" position 2 is outside the list \(its size is 0\)/);
  assert.match(errorOf('rakho l = newList()\ninsertAt(l, 2, 9)\n', 'ur'), /"insertAt" ki position 2 list se bahar hai/);
});

test('built-in swapAt swaps two items, the same on both backends', () => {
  assert.deepEqual(printedBoth('let l = newList()\npush(l, "a")\npush(l, "b")\npush(l, "c")\nswapAt(l, 0, 2)\nprint(join(l, ""))\n'), ['cba']);
});

test('swapAt with a position outside the list stops with a friendly message', () => {
  assert.match(errorOf('let l = newList()\npush(l, 1)\nswapAt(l, 0, 5)\n'), /"swapAt" position 5 is outside the list \(its size is 1\)/);
});

test('built-in fixed shows a fixed number of decimal digits, the same on both backends', () => {
  assert.deepEqual(printedBoth('print(fixed(3.14159, 2))\nprint(fixed(2, 0))\n'), ['3.14', '2']);
});

test('fixed with digits outside 0 to 10 stops with a friendly message in both languages', () => {
  assert.match(errorOf('print(fixed(1, 11))\n'), /"fixed" needs digits from 0 to 10, but got 11/);
  assert.match(errorOf('print(fixed(1, 11))\n', 'ur'), /"fixed" ko 0 se 10 tak digits chahiye, lekin 11 mila/);
});

test('built-in log gives the natural logarithm, the same on both backends', () => {
  assert.deepEqual(printedBoth('print(log(1))\nprint(round(log(10) * 1000))\n'), ['0', '2303']);
});

test('log of 0 or less stops with a friendly message in both languages', () => {
  assert.match(errorOf('print(log(0))\n'), /"log" needs a number above 0, but got 0/);
  assert.match(errorOf('print(log(0))\n', 'ur'), /"log" ko 0 se bada number chahiye, lekin 0 mila/);
});

test('built-in sliceList gives a part of the list, the same on both backends', () => {
  assert.deepEqual(printedBoth('let l = newList()\npush(l, 1)\npush(l, 2)\npush(l, 3)\npush(l, 4)\nlet m = sliceList(l, 1, 3)\nprint(join(m, "-"))\nprint(size(l))\n'), ['2-3', '4']);
});

test('sliceList with positions outside the list stops with a friendly message', () => {
  assert.match(errorOf('let l = newList()\npush(l, 1)\nprint(sliceList(l, 0, 4))\n'), /"sliceList" needs positions from 0 up to the list size \(1\)/);
});

test('built-in letterAt gives the letter at a position, the same on both backends', () => {
  assert.deepEqual(printedBoth('print(letterAt("abc", 0))\nprint(letterAt("abc", 1))\n'), ['a', 'b']);
});

test('letterAt outside the text stops with a friendly message in both languages', () => {
  assert.match(errorOf('print(letterAt("abc", 3))\n'), /"letterAt" position 3 is outside the text \(its length is 3\)/);
  assert.match(errorOf('print(letterAt("abc", 3))\n', 'ur'), /"letterAt" ki position 3 text se bahar hai/);
});

test('built-in padLeft fills the left side with one letter, the same on both backends', () => {
  assert.deepEqual(printedBoth('print(padLeft("7", 3, "0"))\nprint(padLeft("12345", 3, "0"))\n'), ['007', '12345']);
});

test('padLeft with a fill text that is not one letter stops with a friendly message', () => {
  assert.match(errorOf('print(padLeft("7", 3, "ab"))\n'), /"padLeft" needs a fill text of exactly one letter/);
  assert.match(errorOf('print(padLeft("7", 3, "ab"))\n', 'ur'), /"padLeft" ko ek hi harf ka fill text chahiye/);
});
