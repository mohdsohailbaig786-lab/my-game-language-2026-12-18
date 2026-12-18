// New built-ins: each program runs on the VM and on the JavaScript backend, and both must print the same.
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
  assert.fail('the program should have stopped with an error');
  return '';
}

test('pow gives a number raised to a power', () => {
  assert.deepEqual(printedBoth('print(pow(2, 10))\nprint(pow(9, 0.5))\nprint(pow(5, 0))\n'), ['1024', '3', '1']);
});

test('lerp gives the point between two numbers, t from 0 to 1', () => {
  assert.deepEqual(printedBoth('print(lerp(0, 10, 0.25))\nprint(lerp(2, 4, 1))\nprint(lerp(2, 4, 0))\n'), ['2.5', '4', '2']);
});

test('atan2 gives the angle of a point, in radians', () => {
  assert.deepEqual(printedBoth('print(round(atan2(1, 0) * 100))\nprint(round(atan2(0, -1) * 100))\nprint(round(atan2(-1, 0) * 100))\n'), ['157', '314', '-157']);
});

test('wrap keeps a number inside a range by going round, and refuses a range that is not going up', () => {
  assert.deepEqual(printedBoth('print(wrap(12, 0, 10))\nprint(wrap(-1, 0, 10))\nprint(wrap(5, 0, 10))\n'), ['2', '9', '5']);
  assert.ok(errorOf('print(wrap(1, 5, 5))\n').includes('"wrap" needs hi to be more than lo'));
  assert.ok(errorOf('likho(wrap(1, 5, 5))\n', 'ur').includes('"wrap" ko chahiye ki hi, lo se bada ho'));
});

test('upper turns a text into capitals', () => {
  assert.deepEqual(printedBoth('print(upper("abc"))\n'), ['ABC']);
});

test('lower turns a text into small letters', () => {
  assert.deepEqual(printedBoth('print(lower("MiRzA"))\n'), ['mirza']);
});

// Source text that makes a list called name with the given values (the language has no list literal).
const L = (name, vals, kw = 'let') => [`${kw} ${name} = newList()`, ...vals.map((v) => `push(${name}, ${v})`)].join('\n');

test('sum adds up a list of numbers, and refuses a list with a text in it', () => {
  assert.deepEqual(printedBoth(`${L('xs', ['2', '5'])}\nprint(sum(xs))\nprint(sum(newList()))\n`), ['7', '0']);
  assert.ok(errorOf(`${L('ws', ['"a"'])}\nprint(sum(ws))\n`).includes('"sum" needs a list of numbers'));
});

test('reverse turns a list round, in place', () => {
  assert.deepEqual(printedBoth(`${L('xs', ['1', '2', '3'])}\nreverse(xs)\nprint(at(xs, 0))\nprint(size(xs))\n`), ['3', '3']);
});

test('pickRandom gives one value from the list, and refuses an empty list', () => {
  assert.deepEqual(printedBoth(`${L('xs', ['7'])}\nprint(pickRandom(xs))\n`), ['7']);
  assert.ok(errorOf('print(pickRandom(newList()))\n').includes('"pickRandom" needs a list with at least one value'));
});
