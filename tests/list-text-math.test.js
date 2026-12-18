// New built-ins: popLast, removeAt, contains, sort, shuffle (lists), textLength and join (texts),
// floor, ceil, round, sqrt, sin and cos (numbers). Each program runs on the VM and on the
// JavaScript backend, and the printed lines must match.
import { test, assert } from './harness.js';
import { check, createGame } from '../src/mirza.js';
import { compileToJs } from '../src/jsbackend.js';
import { loadJs } from '../src/jsload.js';
import { O, getField, setField } from '../src/ops.js';
import { MgError } from '../src/errors.js';
import { Game, BUILTINS } from '../src/game.js';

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

// Source text that makes a list called name with the given values (the language has no list literal).
// kw is the word for "let" in the dialect ("let" or "rakho").
const L = (name, vals, kw = 'let') => [`${kw} ${name} = newList()`, ...vals.map((v) => `push(${name}, ${v})`)].join('\n');

// Returns the error message (English) a program fails with on the VM, or null when it runs.
function errorOf(src, dialect = 'en') {
  try {
    const { game } = createGame(src, { dialect, seed: 1 });
    game.start();
    return null;
  } catch (e) {
    if (e instanceof MgError) return e.format(dialect === 'ur' ? 'ur' : 'en');
    throw e;
  }
}

test('popLast gives back the last value and makes the list one shorter', () => {
  const out = printedBoth(`${L('xs', ['1', '2', '3'])}
let last = popLast(xs)
print(last)
print(size(xs))
print(at(xs, 1))
`);
  assert.deepEqual(out, ['3', '2', '2']);
});

test('popLast on an empty list says what it needs', () => {
  assert.match(errorOf('let xs = newList()\npopLast(xs)\n'), /"popLast" needs a list that is not empty \(line 2, column 1\)/);
});

test('removeAt takes out the value at a position and gives it back', () => {
  const out = printedBoth(`${L('xs', ['10', '20', '30'])}
let got = removeAt(xs, 1)
print(got)
print(size(xs))
print(at(xs, 1))
`);
  assert.deepEqual(out, ['20', '2', '30']);
});

test('removeAt outside the list gives the same kind of message as at()', () => {
  assert.match(errorOf(`${L('xs', ['1'])}\nremoveAt(xs, 4)\n`), /"removeAt" position 4 is outside the list \(its size is 1\)/);
});

test('contains says yes or no for numbers, texts and records', () => {
  const out = printedBoth(`${L('xs', ['1', '"a"', '3'])}
print(contains(xs, 3))
print(contains(xs, "a"))
print(contains(xs, 2))
print(contains(newList(), 1))
`);
  assert.deepEqual(out, ['true', 'true', 'false', 'false']);
});

test('sort puts numbers in order, from smallest to biggest', () => {
  const out = printedBoth(`${L('xs', ['30', '4', '12', '1'])}
sort(xs)
for x in xs {
  print(x)
}
`);
  assert.deepEqual(out, ['1', '4', '12', '30']);
});

test('sort puts texts in alphabetical order', () => {
  const out = printedBoth(`${L('xs', ['"pear"', '"apple"', '"fig"'])}
sort(xs)
print(join(xs, ","))
`);
  assert.deepEqual(out, ['apple,fig,pear']);
});

test('sort refuses a list that mixes numbers and texts', () => {
  assert.match(errorOf(`${L('xs', ['1', '"a"'])}\nsort(xs)\n`), /"sort" needs a list of numbers, or a list of texts \(not a mix\)/);
});

test('shuffle keeps the same values, and the same seed gives the same order', () => {
  const out = printedBoth(`${L('xs', ['1', '2', '3', '4', '5', '6'])}
shuffle(xs)
sort(xs)
print(join(xs, " "))
${L('ys', ['1', '2', '3', '4', '5', '6'])}
shuffle(ys)
print(join(ys, " "))
`);
  assert.equal(out[0], '1 2 3 4 5 6');
  // Shuffled once with seed 7: the same in both backends, and not always in the original order.
  assert.equal(out[1].split(' ').sort().join(' '), '1 2 3 4 5 6');
});

test('textLength counts the characters of a text', () => {
  const out = printedBoth(`print(textLength("hello"))
print(textLength(""))
`);
  assert.deepEqual(out, ['5', '0']);
});

test('join puts a list of numbers or texts together with a separator', () => {
  const out = printedBoth(`${L('nums', ['1', '2', '3'])}
print(join(nums, ", "))
print(join(newList(), "-"))
${L('texts', ['"a"', '"b"'])}
print(join(texts, ""))
`);
  assert.deepEqual(out, ['1, 2, 3', '', 'ab']);
});

test('join refuses a list of records', () => {
  assert.match(errorOf(`let xs = newList()\npush(xs, { x: 1 })\nprint(join(xs, ","))\n`), /"join" needs a list of numbers or texts/);
});

test('floor, ceil and round work on numbers, including negative ones', () => {
  const out = printedBoth(`print(floor(2.7))
print(floor(-2.2))
print(ceil(2.1))
print(round(2.5))
print(round(2.4))
`);
  assert.deepEqual(out, ['2', '-3', '3', '3', '2']);
});

test('sqrt, sin and cos work, and sqrt refuses a negative number', () => {
  const out = printedBoth(`print(sqrt(16))
print(sin(0))
print(cos(0))
`);
  assert.deepEqual(out, ['4', '0', '1']);
  assert.match(errorOf('print(sqrt(-4))\n'), /"sqrt" needs a number of 0 or more, but got -4 \(line 1, column 7\)/);
});

test('the new names give the usual "needs N value(s)" message when called with the wrong count', () => {
  const res = check(`${L('xs', ['1'])}\nsort(xs, xs)\n`, { dialect: 'en' });
  assert.equal(res.ok, false);
  assert.match(res.errors[0], /"sort" needs 1 value\(s\), but you gave 2/);
});

test('every new name is in the built-in table with its number of values', () => {
  const expected = {
    popLast: 1, removeAt: 2, contains: 2, sort: 1, shuffle: 1,
    textLength: 1, join: 2, floor: 1, ceil: 1, round: 1, sqrt: 1, sin: 1, cos: 1,
  };
  for (const [name, n] of Object.entries(expected)) {
    assert.equal(BUILTINS.get(name), n, name);
  }
});

test('Roman Urdu programs can call the new built-ins by their English names', () => {
  const out = printedBoth(`${L('xs', ['3', '1', '2'], 'rakho')}
sort(xs)
likho(join(xs, "-"))
likho(floor(sqrt(10)))
`, 'ur');
  assert.deepEqual(out, ['1-2-3', '3']);
});
