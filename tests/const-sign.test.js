// const (English) and pakka (Roman Urdu), and the sign helper. Each program runs on the VM and
// on the JavaScript backend, and both must print the same lines.
import { test, assert } from './harness.js';
import { createGame, check } from '../src/mirza.js';
import { Game } from '../src/game.js';
import { compileToJs } from '../src/jsbackend.js';
import { loadJs } from '../src/jsload.js';
import { O, getField, setField } from '../src/ops.js';
import { MgError } from '../src/errors.js';

// Runs the program once on the VM and once on the JavaScript backend, and returns the printed lines of each.
function printsOnBoth(src, dialect) {
  const vmLines = [];
  const { game: vmGame } = createGame(src, { dialect, seed: 1, onPrint: (l) => vmLines.push(l) });
  vmGame.start();
  const jsLines = [];
  const jsGame = new Game({ seed: 1, onPrint: (l) => jsLines.push(l) });
  const backend = loadJs(compileToJs(src, { dialect }), { O, getField, setField, MgError }, jsGame);
  jsGame.attach(backend);
  jsGame.start();
  return { vm: vmLines, js: jsLines };
}

const EN = 'en';
const UR = 'ur';

test('const: a constant can be read, and it works inside functions and blocks', () => {
  const src = [
    'const speed = 3',
    'const names = "ship"',
    'fn go(n) {',
    '  return n * speed',
    '}',
    'when start {',
    '  const local = go(2)',
    '  print(local)',
    '  print(names + " " + speed)',
    '}',
  ].join('\n');
  const r = printsOnBoth(src, EN);
  assert.deepEqual(r.vm, ['6', 'ship 3']);
  assert.deepEqual(r.js, r.vm);
});

test('pakka (const) in Roman Urdu does the same thing', () => {
  const src = [
    'pakka speed = 3',
    'kaam go(n) {',
    '  wapas n * speed',
    '}',
    'jab shuru {',
    '  likho(go(4))',
    '}',
  ].join('\n');
  assert.equal(check(src, { dialect: UR }).ok, true);
  const r = printsOnBoth(src, UR);
  assert.deepEqual(r.vm, ['12']);
  assert.deepEqual(r.js, r.vm);
});

test('const: giving a new value to a constant is a friendly error with its line and column', () => {
  const src = 'const speed = 3\nwhen start {\n  speed = 4\n}\n';
  const res = check(src, { dialect: EN });
  assert.equal(res.ok, false);
  assert.match(res.errors[0], /"speed" is a constant \(set with "const"\) and cannot get a new value \(line 3, column 3\)/);
  const js = (() => {
    try {
      compileToJs(src, { dialect: EN });
      return null;
    } catch (e) {
      return e;
    }
  })();
  assert.ok(js instanceof MgError, 'the JS backend also refuses the program');
  assert.equal(js.line, 3);
  assert.equal(js.col, 3);
});

test('pakka: giving a new value to a constant in Roman Urdu is a Roman Urdu error', () => {
  const src = 'pakka speed = 3\nkaam bump() {\n  speed = 4\n}\n';
  const res = check(src, { dialect: UR });
  assert.equal(res.ok, false);
  assert.match(res.errors[0], /"speed" pakka \(const\) hai, is ki value nayi nahi ho sakti \(line 3, column 3\)/);
});

test('const: a function cannot change a constant that is set at the top', () => {
  const src = 'const limit = 5\nfn bump() {\n  limit = limit + 1\n}\nwhen start {\n  bump()\n}\n';
  const res = check(src, { dialect: EN });
  assert.equal(res.ok, false);
  assert.match(res.errors[0], /is a constant/);
});

test('const: the name stays taken, so a let or fn cannot reuse it', () => {
  const res = check('const a = 1\nlet a = 2\n', { dialect: EN });
  assert.equal(res.ok, false);
  assert.match(res.errors[0], /"a" is already used/);
});

test('const: the word const cannot be a variable name', () => {
  const res = check('let const = 1\n', { dialect: EN });
  assert.equal(res.ok, false);
  const ur = check('rakho pakka = 1\n', { dialect: UR });
  assert.equal(ur.ok, false);
});

test('const: a constant needs a value at once', () => {
  const res = check('const a\n', { dialect: EN });
  assert.equal(res.ok, false);
});

test('const: a record stored in a constant can still have its fields changed (same as JS const)', () => {
  const src = 'const p = { x: 1 }\nwhen start {\n  p.x = 5\n  print(p.x)\n}\n';
  assert.equal(check(src, { dialect: EN }).ok, true);
  const r = printsOnBoth(src, EN);
  assert.deepEqual(r.vm, ['5']);
  assert.deepEqual(r.js, r.vm);
});

test('sign: gives 1, -1 or 0, in both backends and both dialects', () => {
  const src = [
    'when start {',
    '  print(sign(5))',
    '  print(sign(-2.5))',
    '  print(sign(0))',
    '  print(sign(0 - 7) * 3)',
    '}',
  ].join('\n');
  const r = printsOnBoth(src, EN);
  assert.deepEqual(r.vm, ['1', '-1', '0', '-3']);
  assert.deepEqual(r.js, r.vm);
  const urSrc = [
    'jab shuru {',
    '  likho(sign(5))',
    '  likho(sign(-2.5))',
    '  likho(sign(0))',
    '  likho(sign(0 - 7) * 3)',
    '}',
  ].join('\n');
  const ur = printsOnBoth(urSrc, UR);
  assert.deepEqual(ur.vm, r.vm);
  assert.deepEqual(ur.js, r.vm);
});

test('sign: a name that is already a builtin cannot be used for a variable', () => {
  const res = check('let sign = 1\n', { dialect: EN });
  assert.equal(res.ok, false);
  assert.match(res.errors[0], /"sign" is already used/);
});

test('sign: needs exactly one number', () => {
  const res = check('when start {\n  print(sign(1, 2))\n}\n', { dialect: EN });
  assert.equal(res.ok, false);
  assert.match(res.errors[0], /"sign" needs 1 value\(s\), but you gave 2/);
});
