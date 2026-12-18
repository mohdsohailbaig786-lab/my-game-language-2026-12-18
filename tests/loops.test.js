// Loop tests: the for-in loop, range(), and frameCount(), in both dialects.
import { test, assert } from './harness.js';
import { createGame, globalsOf } from '../src/mirza.js';
import { MgError } from '../src/errors.js';

const LANGS = [
  {
    label: 'English', dialect: 'en', print: 'print', ret: 'return', iff: 'if', fn: 'fn', let: 'let', frame: 'every frame',
    forIn: (v, list, body) => `for ${v} in ${list} {\n${body}\n}`,
  },
  {
    label: 'Roman Urdu', dialect: 'ur', print: 'likho', ret: 'wapas', iff: 'agar', fn: 'kaam', let: 'rakho', frame: 'har frame',
    forIn: (v, list, body) => `dohrao ${v} mein ${list} {\n${body}\n}`,
  },
];

// Runs a program and returns what print() said. Errors are thrown as they are.
function printed(src, dialect, frames = 0) {
  const out = [];
  const made = createGame(src, { dialect, onPrint: (l) => out.push(l) });
  made.game.start();
  for (let f = 0; f < frames; f++) made.game.tick();
  return out;
}

for (const L of LANGS) {
  test(`${L.label} loops: a for-in loop runs once for each item of a range`, () => {
    const src = L.forIn('x', 'range(1, 5)', `  ${L.print}(x * 10)`);
    assert.deepEqual(printed(src, L.dialect), ['10', '20', '30', '40']);
  });

  test(`${L.label} loops: a for-in loop works on any list, not only range`, () => {
    const src = `${L.let} names = newList()\npush(names, "ali")\npush(names, "sara")\n` +
      L.forIn('n', 'names', `  ${L.print}(n)`);
    assert.deepEqual(printed(src, L.dialect), ['ali', 'sara']);
  });

  test(`${L.label} loops: nested loops work and do not mix up their counters`, () => {
    const src = L.forIn('a', 'range(0, 3)', L.forIn('b', 'range(0, 2)', `  ${L.print}(a * 10 + b)`));
    assert.deepEqual(printed(src, L.dialect), ['0', '1', '10', '11', '20', '21']);
  });

  test(`${L.label} loops: two loops in a row each start from the beginning`, () => {
    const src = L.forIn('x', 'range(0, 2)', `  ${L.print}(x)`) + '\n' + L.forIn('y', 'range(5, 7)', `  ${L.print}(y)`);
    assert.deepEqual(printed(src, L.dialect), ['0', '1', '5', '6']);
  });

  test(`${L.label} loops: the loop variable is gone after the loop`, () => {
    const src = L.forIn('x', 'range(0, 2)', `  ${L.print}(x)`) + `\n${L.print}(x)`;
    assert.throws(() => printed(src, L.dialect), (e) => e instanceof MgError && e.line === 4);
  });

  test(`${L.label} loops: return inside a loop leaves the function early`, () => {
    const src = `${L.fn} firstBig() {\n` +
      `  ${L.forIn('x', 'range(1, 10)', `    ${L.iff} x * x > 20 {\n      ${L.ret} x\n    }`)}\n` +
      `  ${L.ret} 0\n}\n` +
      `${L.print}(firstBig())`;
    assert.deepEqual(printed(src, L.dialect), ['5']);
  });

  test(`${L.label} loops: a loop over a number gives a friendly error with the line`, () => {
    const src = `\n${L.forIn('x', '5', `  ${L.print}(x)`)}`;
    assert.throws(() => printed(src, L.dialect), (e) =>
      e instanceof MgError && e.line === 2 && /needs a list/.test(e.message));
  });

  test(`${L.label} loops: a range that goes backwards is empty`, () => {
    assert.deepEqual(printed(L.forIn('x', 'range(3, 1)', `  ${L.print}(x)`), L.dialect), []);
  });

  test(`${L.label} loops: a range that is too big gives a friendly error`, () => {
    assert.throws(() => printed(`${L.print}(range(0, 200000))`, L.dialect), (e) =>
      e instanceof MgError && /at most 100000/.test(e.message));
  });

  test(`${L.label} loops: frameCount counts the frames that have run`, () => {
    const out = printed(`${L.frame} {\n  ${L.print}(frameCount())\n}`, L.dialect, 3);
    assert.deepEqual(out, ['0', '1', '2']);
  });

  test(`${L.label} loops: a missing "in" gives a friendly hint with the line and column`, () => {
    const src = L.dialect === 'en' ? 'for x 5 {\n}' : 'dohrao x 5 {\n}';
    assert.throws(() => printed(src, L.dialect), (e) =>
      e instanceof MgError && e.line === 1 && /expected "(in|mein)"/.test(e.message));
  });
}

test('range numbers come out the same in English and Roman Urdu programs', () => {
  const en = createGame('let t = 0\nfor x in range(1, 4) {\n  t = t + x\n}', { dialect: 'en' });
  const ur = createGame('rakho t = 0\ndohrao x mein range(1, 4) {\n  t = t + x\n}', { dialect: 'ur' });
  en.game.start();
  ur.game.start();
  assert.deepEqual(Object.values(globalsOf(ur.vm)), Object.values(globalsOf(en.vm)));
  assert.equal(globalsOf(en.vm).t, 6);
});
