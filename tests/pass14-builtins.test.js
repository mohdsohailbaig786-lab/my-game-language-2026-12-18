// Pass 14 built-in tests: each new built-in runs on the VM and on the JavaScript backend, and both must print the same.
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
function errorOf(src) {
  try {
    printedBoth(src);
  } catch (err) {
    if (err instanceof MgError) return err.format();
    throw err;
  }
  throw new Error('the program did not stop with an error');
}

// A Mirza list with the given values (Mirza has no [ ] syntax, so push each value).
const listOf = (...vals) => `let l = newList()\n${vals.map((v) => `push(l, ${v})\n`).join('')}`;

test('built-in average gives the middle value of a list', () => {
  assert.deepEqual(printedBoth(listOf(2, 4, 9) + 'print(average(l))\n'), ['5']);
});

test('average of an empty list stops with a friendly message', () => {
  assert.match(errorOf('let l = newList()\nprint(average(l))\n'), /"average" needs a list of numbers with at least one value/);
});

test('built-in largest finds the biggest number', () => {
  assert.deepEqual(printedBoth(listOf(3, 8, -2) + 'print(largest(l))\n'), ['8']);
});

test('largest of an empty list stops with a friendly message', () => {
  assert.match(errorOf('let l = newList()\nprint(largest(l))\n'), /"largest" needs a list of numbers with at least one value/);
});

test('built-in smallest finds the smallest number', () => {
  assert.deepEqual(printedBoth(listOf(3, 8, -2) + 'print(smallest(l))\n'), ['-2']);
});

test('smallest of an empty list stops with a friendly message', () => {
  assert.match(errorOf('let l = newList()\nprint(smallest(l))\n'), /"smallest" needs a list of numbers with at least one value/);
});

test('built-in countOf counts how many times a value appears', () => {
  assert.deepEqual(printedBoth(listOf(1, 2, 1, 3, 1) + 'print(countOf(l, 1))\n'), ['3']);
  assert.deepEqual(printedBoth(listOf(1, 2) + 'print(countOf(l, 9))\n'), ['0']);
});

test('built-in filledList makes a list of copies', () => {
  assert.deepEqual(printedBoth('print(filledList(3, 7))\n'), ['[7, 7, 7]']);
  assert.deepEqual(printedBoth('print(filledList(0, 1))\n'), ['[]']);
});

test('filledList refuses a count that is not a whole number from 0', () => {
  assert.match(errorOf('print(filledList(-1, 0))\n'), /"filledList" needs a whole number from 0 to 100000, but got -1/);
});

test('built-in trim removes spaces at both ends', () => {
  assert.deepEqual(printedBoth('print(trim("  hi  ") + "!")\n'), ['hi!']);
  assert.deepEqual(printedBoth('print(textLength(trim("   ")))\n'), ['0']);
});

test('built-in startsWith tells whether a text begins with another text', () => {
  assert.deepEqual(printedBoth('print(startsWith("mirza", "mir"))\n'), ['true']);
  assert.deepEqual(printedBoth('print(startsWith("mirza", "zu"))\n'), ['false']);
  assert.deepEqual(printedBoth('if startsWith("mirza", "mir") {\n print("yes")\n}\n'), ['yes']);
});

test('built-in endsWith tells whether a text ends with another text', () => {
  assert.deepEqual(printedBoth('print(endsWith("mirza", "za"))\n'), ['true']);
  assert.deepEqual(printedBoth('print(endsWith("mirza", "mir"))\n'), ['false']);
});

test('built-in repeatText repeats a text', () => {
  assert.deepEqual(printedBoth('print(repeatText("ab", 3))\n'), ['ababab']);
  assert.deepEqual(printedBoth('print(textLength(repeatText("ab", 0)))\n'), ['0']);
});

test('repeatText refuses a count that is not a whole number from 0', () => {
  assert.match(errorOf('print(repeatText("a", -1))\n'), /"repeatText" needs a whole number from 0 to 1000, but got -1/);
});

test('built-in toNumber turns a number text into a number', () => {
  assert.deepEqual(printedBoth('print(toNumber("42") + 1)\n'), ['43']);
});

test('toNumber refuses text that is not a number', () => {
  assert.match(errorOf('print(toNumber("abc"))\n'), /"toNumber" needs text with a number in it, but got "abc"/);
});

test('built-in toText makes text from any value', () => {
  assert.deepEqual(printedBoth('print(toText(4) + "px")\n'), ['4px']);
  assert.deepEqual(printedBoth('print(textLength(toText(12.5)))\n'), ['4']);
});

test('built-in pi is the circle constant', () => {
  assert.deepEqual(printedBoth('print(floor(pi() * 100))\n'), ['314']);
});

test('built-in radians converts degrees to radians', () => {
  assert.deepEqual(printedBoth('print(floor(radians(180) * 100))\n'), ['314']);
});

test('built-in degrees converts radians to degrees', () => {
  assert.deepEqual(printedBoth('print(round(degrees(pi())))\n'), ['180']);
});

test('built-in chance is a random yes or no with a chance p', () => {
  assert.deepEqual(printedBoth('if chance(0) {\n print("yes")\n} else {\n print("no")\n}\n'), ['no']);
  assert.deepEqual(printedBoth('if chance(1) {\n print("yes")\n} else {\n print("no")\n}\n'), ['yes']);
});

test('built-in between checks a number is in a range, both ends included', () => {
  assert.deepEqual(printedBoth('if between(5, 1, 10) {\n print("in")\n} else {\n print("out")\n}\n'), ['in']);
  assert.deepEqual(printedBoth('if between(10, 1, 10) {\n print("in")\n} else {\n print("out")\n}\n'), ['in']);
  assert.deepEqual(printedBoth('if between(11, 1, 10) {\n print("in")\n} else {\n print("out")\n}\n'), ['out']);
});
