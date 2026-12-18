// More built-ins: indexOf (lists), and each program runs on the VM and on the JavaScript backend with the same output.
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

// Source text that makes a list called name with the given values (the language has no list literal).
const L = (name, vals, kw = 'let') => [`${kw} ${name} = newList()`, ...vals.map((v) => `push(${name}, ${v})`)].join('\n');

test('indexOf gives the first position of a value, or -1 when it is not there', () => {
  const out = printedBoth(`${L('xs', ['10', '20', '30', '20'])}
print(indexOf(xs, 20))
print(indexOf(xs, 10))
print(indexOf(xs, 99))
`);
  assert.deepEqual(out, ['1', '0', '-1']);
});

test('indexOf works with texts, and in Roman Urdu', () => {
  const out = printedBoth(`${L('ws', ['"ek"', '"do"'], 'rakho')}
likho(indexOf(ws, "do"))
likho(indexOf(ws, "teen"))
`, 'ur');
  assert.deepEqual(out, ['1', '-1']);
});
