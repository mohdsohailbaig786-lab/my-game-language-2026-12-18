// break and continue, in while and for loops, in both dialects. Every program runs on the VM
// and on the JavaScript backend, and the printed lines must match.
import { test, assert } from './harness.js';
import { check, createGame } from '../src/mirza.js';
import { compileToJs } from '../src/jsbackend.js';
import { loadJs } from '../src/jsload.js';
import { O, getField, setField } from '../src/ops.js';
import { MgError } from '../src/errors.js';
import { Game } from '../src/game.js';

// Runs a program on both backends and returns the printed lines of the VM after checking they match.
function printedBoth(src, dialect = 'en') {
  const vmOut = [];
  const { game } = createGame(src, { dialect, seed: 1, onPrint: (l) => vmOut.push(l) });
  game.start();

  const jsOut = [];
  const jsGame = new Game({ seed: 1, onPrint: (l) => jsOut.push(l) });
  const backend = loadJs(compileToJs(src, { dialect }), { O, getField, setField, MgError }, jsGame);
  jsGame.attach(backend);
  jsGame.start();

  assert.deepEqual(jsOut, vmOut, 'the JavaScript backend prints the same as the VM');
  return vmOut;
}

test('break leaves a while loop at once', () => {
  const out = printedBoth(`let i = 0
while true {
  i = i + 1
  if i == 4 {
    break
  }
}
print(i)
`);
  assert.deepEqual(out, ['4']);
});

test('continue skips the rest of a while body and goes on to the next check', () => {
  const out = printedBoth(`let i = 0
let total = 0
while i < 10 {
  i = i + 1
  if i % 2 == 1 {
    continue
  }
  total = total + i
}
print(total)
`);
  assert.deepEqual(out, ['30']);
});

test('continue in a for loop still moves on to the next item', () => {
  const out = printedBoth(`let xs = newList()
push(xs, 1)
push(xs, 2)
push(xs, 3)
push(xs, 4)
push(xs, 5)
for x in xs {
  if x == 3 {
    continue
  }
  print(x)
}
`);
  assert.deepEqual(out, ['1', '2', '4', '5']);
});

test('break in a for loop stops at the first match', () => {
  const out = printedBoth(`let xs = newList()
push(xs, 7)
push(xs, 8)
push(xs, 9)
for x in xs {
  if x > 7 {
    break
  }
  print(x)
}
print("done")
`);
  assert.deepEqual(out, ['7', 'done']);
});

test('break in an inner loop leaves only the inner loop', () => {
  const out = printedBoth(`let outer = newList()
push(outer, 1)
push(outer, 2)
push(outer, 3)
let inner = newList()
push(inner, 10)
push(inner, 20)
push(inner, 30)
let count = 0
for a in outer {
  for b in inner {
    if b == 20 {
      break
    }
    count = count + 1
  }
  count = count + 100
}
print(count)
`);
  // Each outer round counts one inner item (10), then adds 100: 3 * 101 = 303.
  assert.deepEqual(out, ['303']);
});

test('break and continue both work inside a fn that is called from a loop', () => {
  const out = printedBoth(`fn firstOver(xs, n) {
  for x in xs {
    if x <= n {
      continue
    }
    return x
  }
  return 0
}
let xs = newList()
push(xs, 1)
push(xs, 5)
push(xs, 9)
print(firstOver(xs, 4))
print(firstOver(xs, 20))
`);
  assert.deepEqual(out, ['5', '0']);
});

test('the same loop control works with Roman Urdu words', () => {
  const out = printedBoth(`rakho i = 0
rakho total = 0
jabtak i < 10 {
  i = i + 1
  agar i % 2 == 1 {
    aage
  }
  total = total + i
  agar i == 8 {
    bahar
  }
}
likho(total)
rakho xs = newList()
push(xs, 1)
push(xs, 2)
push(xs, 3)
dohrao x mein xs {
  agar x == 2 {
    aage
  }
  likho(x)
}
`, 'ur');
  // Even numbers up to 8 add to 2 + 4 + 6 + 8 = 20. The list prints 1 and 3.
  assert.deepEqual(out, ['20', '1', '3']);
});

test('break outside a loop is an error that names the word, in English', () => {
  const res = check('break\n', { dialect: 'en' });
  assert.equal(res.ok, false);
  assert.match(res.errors[0], /"break" only works inside a loop \(while or for\) \(line 1, column 1\)/);
});

test('continue outside a loop is an error, in Roman Urdu for a .mgur program', () => {
  const res = check('aage\n', { dialect: 'ur' });
  assert.equal(res.ok, false);
  assert.match(res.errors[0], /^"aage" sirf loop ke andar chalta hai/);
});

test('break inside a fn that is not inside a loop is an error, even if the fn is called from a loop', () => {
  const res = check(`fn stop() {
  break
}
let i = 0
while i < 3 {
  i = i + 1
  stop()
}
`, { dialect: 'en' });
  assert.equal(res.ok, false);
  assert.match(res.errors[0], /"break" only works inside a loop/);
  assert.match(res.errors[0], /\(line 2, column 3\)/);
});

test('break is a keyword now, so it cannot be used as a variable name', () => {
  const res = check('let break = 1\n', { dialect: 'en' });
  assert.equal(res.ok, false);
});

// A quick tap on a phone: the key goes down and up between two steps. keyDown must still be true
// for the next step, on the VM and on the JavaScript backend, and in a replay of the recording.
test('a tap that is released before the next step still counts as keyDown for that step', () => {
  const src = `let n = 0
every frame {
  if keyDown("Space") { n = n + 1 }
  print(n)
}
`;
  const vmOut = [];
  const { game } = createGame(src, { dialect: 'en', seed: 1, onPrint: (l) => vmOut.push(l) });
  game.start();
  const log = game.record();
  game.press('Space');
  game.release('Space');
  game.tick();
  game.tick();
  assert.deepEqual(vmOut, ['1', '1'], 'held for the step after the tap, not after');

  const jsOut = [];
  const jsGame = new Game({ seed: 1, onPrint: (l) => jsOut.push(l) });
  jsGame.attach(loadJs(compileToJs(src, { dialect: 'en' }), { O, getField, setField, MgError }, jsGame));
  jsGame.start();
  jsGame.press('Space');
  jsGame.release('Space');
  jsGame.tick();
  jsGame.tick();
  assert.deepEqual(jsOut, vmOut, 'the JavaScript backend matches');

  const again = [];
  const second = createGame(src, { dialect: 'en', seed: 1, onPrint: (l) => again.push(l) });
  second.game.start();
  second.game.replay(log);
  assert.deepEqual(again, vmOut, 'a replay of the recording matches');
});
