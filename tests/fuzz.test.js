// Accuracy tests: the VM and the JavaScript backend must agree on everything.
// 1. A small program maker with fixed seeds writes many programs (numbers, text, lists, records,
//    loops, functions, mistakes on purpose). Each one runs on both sides, in English and in
//    Roman Urdu. Prints, globals and the error (text, line, column) must be the same.
// 2. A table of edge cases with the answers worked out by hand.

import { test, assert } from './harness.js';
import { compileSource } from '../src/mirza.js';
import { VM } from '../src/vm.js';
import { Game } from '../src/game.js';
import { compileToJs } from '../src/jsbackend.js';
import { loadJs } from '../src/jsload.js';
import { O, getField, setField } from '../src/ops.js';
import { MgError } from '../src/errors.js';
import { DIALECTS } from '../src/keywords.js';

// JSON that keeps undefined, -0 and NaN apart.
function snap(v) {
  return JSON.stringify(v, (k, x) => {
    if (x === undefined) return '<undef>';
    if (typeof x === 'number') {
      if (Object.is(x, -0)) return '<-0>';
      if (Number.isNaN(x)) return '<NaN>';
      if (!Number.isFinite(x)) return String(x);
    }
    return x;
  });
}

// Runs one program on one side. Returns what happened: prints, globals and the error.
function runOne(src, dialect, side, { presses = ['Space'], frames = 3 } = {}) {
  const prints = [];
  const game = new Game({ seed: 11, onPrint: (l) => prints.push(l) });
  let globals;
  let err = null;
  try {
    if (side === 'vm') {
      const vm = new VM(compileSource(src, { dialect }), game);
      game.attach(vm);
      globals = () => vm.globals.slice();
    } else {
      compileSource(src, { dialect }); // the same checks as the VM path
      const backend = loadJs(compileToJs(src, { dialect }), { O, getField, setField, MgError }, game);
      game.attach(backend);
      globals = () => backend.globals.slice();
    }
    game.start();
    for (const k of presses) game.press(k);
    for (let i = 0; i < frames; i++) game.tick();
  } catch (e) {
    if (e instanceof MgError) err = { text: e.format(dialect), line: e.line, col: e.col };
    else err = { text: `internal: ${e && e.stack}` };
  }
  return { prints, globals: globals ? snap(globals()) : null, err };
}

export function both(src, dialect, opts) {
  return { vm: runOne(src, dialect, 'vm', opts), js: runOne(src, dialect, 'js', opts) };
}

// When a step runs too long, the VM may have done the first part of the last statement and the
// JavaScript backend not (it counts a statement's steps before it runs it). So the error must be
// the same, and the prints the same up to one last line.
function sameWhenTooSlow(vm, js, label) {
  assert.deepEqual(js.err, vm.err, `${label}: same error and place`);
  const n = Math.min(vm.prints.length, js.prints.length);
  assert.ok(Math.abs(vm.prints.length - js.prints.length) <= 1, `${label}: prints ${vm.prints.length} and ${js.prints.length}`);
  assert.deepEqual(js.prints.slice(0, n), vm.prints.slice(0, n), `${label}: same prints`);
}

// ---------- Part 1: the program maker ----------

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const WORD = {};
for (const [d, map] of Object.entries(DIALECTS)) {
  WORD[d] = {};
  for (const [word, canon] of Object.entries(map)) WORD[d][canon] = word;
}

// Writes one program. The same seed gives the same shape in both dialects, only the words differ.
export function makeProgram(seed, dialect, forever = false) {
  const r = rng(seed * 7919 + 13);
  const W = (c) => WORD[dialect][c];
  const pick = (a) => a[Math.floor(r() * a.length)];
  const chance = (p) => r() < p;
  const int = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  const mistake = chance(0.25); // one program in four may contain a deliberate mistake
  let mistakeLeft = mistake ? 1 : 0;
  const slip = () => {
    if (mistakeLeft > 0 && chance(0.08)) {
      mistakeLeft--;
      return true;
    }
    return false;
  };

  const numVars = ['n0', 'n1', 'n2'];
  const strVars = ['s0', 's1'];
  const lists = ['li', 'lj', 'lk']; // lj is another name for li; lk is separate
  const recs = ['rc', 'rd']; // rd is another name for rc
  let counter = 0;
  const lines = [];
  let scopeNums = []; // numbers that exist only here (parameters and loop counters)

  const numLeaf = () => {
    const c = r();
    if (c < 0.3) return pick(['0', '1', '2', '3', '7', '10', '25', '100', '0.5', '2.25', '0.1', '1.5']);
    if (c < 0.75) return pick([...numVars, ...scopeNums]);
    if (c < 0.85) return `${pick(recs)}.${pick(['a', 'b'])}`;
    if (c < 0.93) return `size(${pick(lists)})`;
    return `at(${pick(lists)}, ${int(0, 2)})`;
  };
  const num = (d) => {
    if (d <= 0) return numLeaf();
    const c = r();
    if (c < 0.2) return numLeaf();
    if (c < 0.55) return `(${num(d - 1)} ${pick(['+', '-', '*'])} ${num(d - 1)})`;
    if (c < 0.65) {
      const bad = slip();
      return `(${num(d - 1)} ${pick(['/', '%'])} ${bad ? '0' : pick(['2', '3', '4', '0.5', '7', '-3'])})`;
    }
    if (c < 0.7) return `(0 - ${num(d - 1)})`;
    if (c < 0.74) return `-${numLeaf()}`;
    if (c < 0.8) return `${pick(['floor', 'ceil', 'round', 'abs', 'sign'])}(${num(d - 1)})`;
    if (c < 0.86) return `${pick(['min', 'max'])}(${num(d - 1)}, ${num(d - 1)})`;
    if (c < 0.9) return `clamp(${num(d - 1)}, ${int(-5, 0)}, ${int(1, 30)})`;
    if (c < 0.93) return `at(${pick(lists)}, wrap(floor(abs(${num(d - 1)})), 0, size(${pick(lists)})))`;
    if (c < 0.95) return `randInt(1, ${int(2, 9)})`;
    if (c < 0.97) return `wrap(${num(d - 1)}, ${int(-3, 0)}, ${int(1, 6)})`;
    return fnCalls.length ? `${pick(fnCalls)}(${num(d - 1)}, ${num(d - 1)})` : numLeaf();
  };
  const str = (d) => {
    const c = r();
    if (d <= 0 || c < 0.3) return pick(['""', '"a"', '"Mirza"', '"10"', '"abc"', '"Z"', ...strVars]);
    if (c < 0.6) return `(${str(d - 1)} + ${str(d - 1)})`;
    if (c < 0.8) return `(${str(d - 1)} + ${num(d - 1)})`;
    if (c < 0.9) return `${pick(['upper', 'lower'])}(${str(d - 1)})`;
    return pick(strVars);
  };
  const bool = (d) => {
    const c = r();
    if (d <= 0 || c < 0.35) return `(${num(0)} ${pick(['<', '<=', '>', '>=', '==', '!='])} ${num(0)})`;
    if (c < 0.5) return `(${str(1)} ${pick(['<', '<=', '>', '>=', '==', '!='])} ${str(1)})`;
    if (c < 0.7) return `(${bool(d - 1)} ${W('and')} ${bool(d - 1)})`;
    if (c < 0.8) return `(${bool(d - 1)} ${W('or')} ${bool(d - 1)})`;
    if (c < 0.88) return `${W('not')} ${bool(d - 1)}`;
    if (c < 0.94) return `contains(${pick(lists)}, ${num(1)})`;
    if (c < 0.97) return pick([W('true'), W('false')]);
    return `(${num(1)} == ${str(0)})`;
  };

  const fnCalls = [];
  const pad = (n) => '  '.repeat(n);
  // Writes statements into `out`. loop tells whether break and continue are allowed. frozen
  // means the lists must not change (we are walking one).
  const stmts = (out, ind, d, loop, frozen) => {
    const n = int(1, d > 1 ? 4 : 2);
    for (let i = 0; i < n; i++) stmt(out, ind, d, loop, frozen);
  };
  const stmt = (out, ind, d, loop, frozen) => {
    const c = r();
    const p = pad(ind);
    if (c < 0.22) out.push(`${p}print(${pick([num(2), str(1), bool(2), num(1)])})`);
    else if (c < 0.36) out.push(`${p}${pick(numVars)} = ${num(2)}`);
    else if (c < 0.42) out.push(`${p}${pick(strVars)} = ${str(2)}`);
    else if (c < 0.5) out.push(`${p}${pick(recs)}.${pick(['a', 'b'])} = ${num(2)}`);
    else if (c < 0.58 && !frozen) {
      const l = pick(lists);
      const k = r();
      if (k < 0.45) out.push(`${p}push(${l}, ${num(1)})`);
      else if (k < 0.7) out.push(`${p}setAt(${l}, ${slip() ? 99 : `wrap(floor(abs(${num(1)})), 0, size(${l}))`}, ${num(1)})`);
      else if (k < 0.8) out.push(`${p}sort(${l})`);
      else if (k < 0.9) out.push(`${p}reverse(${l})`);
      else out.push(`${p}push(${l}, ${num(0)})\n${p}print(sum(${l}))`);
    } else if (c < 0.7 && d > 0) {
      out.push(`${p}${W('if')} ${bool(2)} {`);
      stmts(out, ind + 1, d - 1, loop, frozen);
      if (chance(0.5)) {
        out.push(`${p}} ${W('else')} {`);
        stmts(out, ind + 1, d - 1, loop, frozen);
      }
      out.push(`${p}}`);
    } else if (c < 0.8 && d > 0) {
      const v = `i${counter++}`;
      out.push(`${p}${W('let')} ${v} = 0`);
      out.push(`${p}${W('while')} ${v} < ${int(1, 8)} {`);
      out.push(`${pad(ind + 1)}${v} = ${v} + 1`);
      const saved = scopeNums;
      scopeNums = [...scopeNums, v];
      stmts(out, ind + 1, d - 1, true, frozen);
      if (chance(0.5)) out.push(`${pad(ind + 1)}${W('if')} ${bool(1)} {\n${pad(ind + 2)}${W(pick(['break', 'continue']))}\n${pad(ind + 1)}}`);
      scopeNums = saved;
      out.push(`${p}}`);
    } else if (c < 0.88 && d > 0) {
      const v = `e${counter++}`;
      const over = chance(0.5) ? `range(${int(-2, 1)}, ${int(2, 6)})` : pick(lists);
      const walk = over !== 'li' && over !== 'lj' && over !== 'lk' ? frozen : true;
      out.push(`${p}${W('for')} ${v} ${W('in')} ${over} {`);
      const saved = scopeNums;
      scopeNums = [...scopeNums, v];
      // A list holds only numbers here, so the loop value can be used as a number.
      stmts(out, ind + 1, d - 1, true, walk);
      if (chance(0.4)) out.push(`${pad(ind + 1)}${W('if')} ${bool(1)} {\n${pad(ind + 2)}${W(pick(['break', 'continue']))}\n${pad(ind + 1)}}`);
      scopeNums = saved;
      out.push(`${p}}`);
    } else if (c < 0.94) {
      const v = `t${counter++}`;
      out.push(`${p}${W('let')} ${v} = ${num(2)}`);
      scopeNums = [...scopeNums, v];
    } else if (fnCalls.length) {
      out.push(`${p}print(${pick(fnCalls)}(${num(1)}, ${num(1)}))`);
    } else {
      out.push(`${p}print(${num(1)})`);
    }
  };

  // The top of the program: the globals.
  lines.push(`${W('let')} n0 = ${int(-5, 20)}`);
  lines.push(`${W('let')} n1 = ${pick(['0.5', '3', '-2', '7.25', '100'])}`);
  lines.push(`${W('let')} n2 = ${int(0, 9)}`);
  lines.push(`${W('let')} s0 = ${pick(['"a"', '"b"', '"10"', '""'])}`);
  lines.push(`${W('let')} s1 = ${pick(['"Mirza"', '"z"', '"9"'])}`);
  lines.push(`${W('let')} li = [${int(1, 9)}, ${int(1, 9)}, ${int(1, 9)}]`.replace(/\[(.*)\]/, 'newList()'));
  lines.push(`${W('let')} lj = li`);
  lines.push(`${W('let')} lk = newList()`);
  lines.push(`${W('let')} rc = { a: ${int(0, 9)}, b: ${pick(['0.5', '2', '-4'])} }`);
  lines.push(`${W('let')} rd = rc`);
  lines.push(`push(li, ${int(1, 9)})\npush(li, ${int(1, 9)})\npush(li, ${int(1, 9)})`);
  lines.push(`push(lk, ${int(1, 9)})\npush(lk, ${int(1, 9)})\npush(lk, 4)`);

  // Functions. A function can only call the ones above it.
  // (The never-ending kind has no functions: a step counted inside a called function can be
  // reported a few steps apart in the two, which is checked by hand-written cases instead.)
  const fnCount = forever ? 0 : int(0, 3);
  for (let i = 0; i < fnCount; i++) {
    const saved = scopeNums;
    scopeNums = ['x', 'y'];
    const out = [];
    stmts(out, 1, 2, false, false);
    out.push(`  ${W('return')} ${num(2)}`);
    lines.push(`${W('fn')} f${i}(x, y) {\n${out.join('\n')}\n}`);
    scopeNums = saved;
    fnCalls.push(`f${i}`);
  }
  // Recursion: it adds 1 to n down to 0. Some programs go deeper than the call limit.
  if (!forever && chance(0.4)) {
    lines.push(`${W('fn')} rec(n) {\n  ${W('if')} n <= 0 {\n    ${W('return')} 0\n  }\n  ${W('return')} n + rec(n - 1)\n}`);
    lines.push(`print(rec(${chance(0.15) ? 230 : int(0, 120)}))`);
  }

  // Main: some statements at the top, then the start handler and a key handler.
  const main = [];
  scopeNums = [];
  stmts(main, 0, 2, false, false);
  lines.push(main.join('\n'));
  if (forever) {
    // A loop that does not end by itself, so the step limit must stop it at the same place.
    const spin = [];
    const saved = scopeNums;
    scopeNums = ['spin'];
    stmts(spin, 1, 2, true, false);
    scopeNums = saved;
    lines.push(`${W('let')} spin = 0\n${W('while')} spin >= 0 {\n  spin = (spin + 1) % 1000\n${spin.join('\n')}\n}`);
  }
  scopeNums = [];
  const start = [];
  stmts(start, 1, 3, false, false);
  lines.push(`${W('when')} ${W('start')} {\n${start.join('\n')}\n}`);
  scopeNums = [];
  const key = [];
  stmts(key, 1, 2, false, false);
  lines.push(`${W('when')} ${W('key')} "Space" {\n${key.join('\n')}\n}`);
  // The end of the program shows the state, so a hidden difference cannot hide.
  lines.push(`${W('when')} ${W('start')} {\n  print(sum(li))\n  print(rc.a)\n}`);
  return `${lines.join('\n')}\n`;
}

const SEEDS = 150;
let stats = null;

function fuzzStats() {
  if (stats) return stats;
  stats = { ran: 0, finished: 0, failed: 0, compileErrors: 0 };
  return stats;
}

for (let seed = 1; seed <= SEEDS; seed++) {
  test(`fuzz ${seed}: the VM and the JS backend agree, in English and Roman Urdu`, () => {
    const s = fuzzStats();
    const results = {};
    for (const dialect of ['en', 'ur']) {
      const src = makeProgram(seed, dialect);
      const { vm, js } = both(src, dialect);
      assert.ok(!(vm.err && vm.err.text.startsWith('internal')), `VM internal error: ${vm.err && vm.err.text}\n${src}`);
      assert.deepEqual(js, vm, `seed ${seed} (${dialect}) differs\n${src}`);
      results[dialect] = vm;
    }
    // The two dialects are the same program, so they must do the same thing.
    assert.deepEqual(results.ur.prints, results.en.prints, `seed ${seed}: prints differ between dialects`);
    assert.equal(results.ur.globals, results.en.globals, `seed ${seed}: globals differ between dialects`);
    assert.equal(!!results.ur.err, !!results.en.err, `seed ${seed}: error in only one dialect`);
    if (results.en.err) assert.equal(results.ur.err.line, results.en.err.line, `seed ${seed}: error line differs between dialects`);
    s.ran++;
    if (results.en.err) s.failed++;
    else s.finished++;
  });
}

for (let seed = 1; seed <= 60; seed++) {
  test(`fuzz slow ${seed}: a loop that never ends stops at the same place in both`, () => {
    for (const dialect of ['en', 'ur']) {
      const src = makeProgram(seed + 1000, dialect, true);
      const { vm, js } = both(src, dialect);
      assert.ok(!(vm.err && vm.err.text.startsWith('internal')), `VM internal error: ${vm.err && vm.err.text}\n${src}`);
      if (vm.err && /too long|bahut lamba/.test(vm.err.text)) sameWhenTooSlow(vm, js, `slow seed ${seed} (${dialect})\n${src}`);
      else assert.deepEqual(js, vm, `slow seed ${seed} (${dialect}) differs\n${src}`);
    }
  });
}

test('fuzz: most programs run to the end, and some stop on purpose with an error, so both paths are tested', () => {
  const s = fuzzStats();
  assert.equal(s.ran, SEEDS);
  assert.ok(s.finished >= SEEDS * 0.5, `only ${s.finished} of ${SEEDS} programs finished`);
  assert.ok(s.failed >= 5, `only ${s.failed} programs ended with an error`);
});

test('fuzz: the program maker writes the same program for the same seed', () => {
  assert.equal(makeProgram(5, 'en'), makeProgram(5, 'en'));
  assert.notEqual(makeProgram(5, 'en'), makeProgram(6, 'en'));
});

// ---------- Part 2: edge cases worked out by hand ----------

// Turns English source into Roman Urdu source by changing only the keywords (text in quotes stays).
function toUrdu(src) {
  return src.split(/("[^"\n]*")/).map((part, i) => {
    if (i % 2 === 1) return part;
    return part.replace(/[A-Za-z_][A-Za-z_0-9]*/g, (w) => WORD.ur[w] || w);
  }).join('');
}

// Puts the body in "when start { }". A "fn" must sit at the top of the file, so those blocks
// are moved above it. lineMap[n] is the line in the final source for line n of the body.
function hoist(body) {
  const fns = [];
  const rest = [];
  const origin = []; // for each final line: the 1-based body line it came from
  const lines = body.split('\n');
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].startsWith('fn ')) {
      let j = i;
      while (lines[j] !== '}') j++;
      for (let k = i; k <= j; k++) fns.push([lines[k], k + 1]);
      i = j;
    } else rest.push([lines[i], i + 1]);
  }
  const all = [...fns, ['when start {', 0], ...rest, ['}', 0]];
  const lineMap = {};
  all.forEach(([, from], idx) => { if (from) lineMap[from] = idx + 1; });
  return { src: `${all.map(([t]) => t).join('\n')}\n`, lineMap };
}
const prog = (body) => hoist(body).src;

const PRINTS = [
  ['integer maths stays whole', 'print(7 + 5 * 2)\nprint(10 - 25)\nprint(6 * 7)', ['17', '-15', '42']],
  ['division gives a fraction when it does not divide', 'print(7 / 2)\nprint(8 / 2)\nprint(1 / 4)', ['3.5', '4', '0.25']],
  ['float maths shows the usual rounding', 'print(0.1 + 0.2)\nprint(1.1 * 3)', ['0.30000000000000004', '3.3000000000000003']],
  ['the sign of a modulo follows the left number', 'print(7 % 3)\nprint(-7 % 3)\nprint(7 % -3)\nprint(-7 % -3)\nprint(5.5 % 2)', ['1', '-1', '1', '-1', '1.5']],
  ['a minus sign in front of a group', 'print(-(2 + 3))\nprint(0 - -4)', ['-5', '4']],
  ['wrap gives a positive answer for a negative number', 'print(wrap(-1, 0, 5))\nprint(wrap(7, 0, 5))\nprint(wrap(-7, 0, 5))', ['4', '2', '3']],
  ['rounding functions', 'print(floor(-1.5))\nprint(ceil(-1.5))\nprint(round(2.5))\nprint(round(-2.5))\nprint(round(1.4))', ['-2', '-1', '3', '-2', '1']],
  ['text compare uses alphabet order, and text is not a number', 'print("a" < "b")\nprint("b" < "a")\nprint("abc" == "abc")\nprint("10" < "9")\nprint("10" == 10)\nprint("Z" < "a")', ['true', 'false', 'true', 'true', 'false', 'true']],
  ['joining text and numbers', 'print("a" + 1)\nprint(1 + "a")\nprint("x" + 1.5)\nprint("" + 0)', ['a1', '1a', 'x1.5', '0']],
  ['equal and not equal never complain about the kind', 'print(1 == "1")\nprint(true != false)\nprint(2 == 2.0)', ['false', 'true', 'true']],
  ['lists share one body: a second name sees every change', 'let a = newList()\nlet b = a\npush(a, 1)\npush(b, 2)\nprint(size(a))\nprint(at(b, 1))\nlet c = newList()\npush(c, 9)\nprint(size(a))', ['2', '2', '2']],
  ['records share one body: a second name sees every change', 'let p = { x: 1, y: 2 }\nlet q = p\nq.x = 10\nprint(p.x)\nlet r = { x: 1, y: 2 }\nr.x = 5\nprint(p.x)', ['10', '10']],
  ['a record inside a list is the same record', 'let l = newList()\nlet p = { v: 1 }\npush(l, p)\np.v = 7\nprint(at(l, 0).v)', ['7']],
  ['a list given to a function can be changed by it', 'fn add(l) {\n  push(l, 5)\n}\nlet l = newList()\nadd(l)\nadd(l)\nprint(size(l))', ['2']],
  ['a number given to a function is copied', 'fn bump(n) {\n  n = n + 1\n  return n\n}\nlet n = 1\nprint(bump(n))\nprint(n)', ['2', '1']],
  ['break leaves the loop and continue skips to the next round', 'let total = 0\nfor i in range(0, 10) {\n  if i == 3 {\n    continue\n  }\n  if i == 6 {\n    break\n  }\n  total = total + i\n}\nprint(total)', ['12']],
  ['break only leaves the inner loop', 'let n = 0\nfor i in range(0, 3) {\n  for j in range(0, 5) {\n    if j == 2 {\n      break\n    }\n    n = n + 1\n  }\n}\nprint(n)', ['6']],
  ['a while loop with continue still ends when the counter moves first', 'let i = 0\nlet n = 0\nwhile i < 6 {\n  i = i + 1\n  if i % 2 == 0 {\n    continue\n  }\n  n = n + i\n}\nprint(n)', ['9']],
  ['an empty range and a backwards range make no rounds', 'let n = 0\nfor i in range(3, 3) {\n  n = n + 1\n}\nfor i in range(5, 2) {\n  n = n + 1\n}\nprint(n)', ['0']],
  ['recursion works to a good depth', 'fn rec(n) {\n  if n <= 0 {\n    return 0\n  }\n  return n + rec(n - 1)\n}\nprint(rec(150))', ['11325']],
  ['fib by recursion', 'fn fib(n) {\n  if n < 2 {\n    return n\n  }\n  return fib(n - 1) + fib(n - 2)\n}\nprint(fib(15))', ['610']],
  ['and and or stop early, so the right side may be wrong', 'print(false and (1 / 0 > 1))\nprint(true or (1 / 0 > 1))', ['false', 'true']],
  ['a function without return gives nothing', 'fn f() {\n  let a = 1\n}\nprint(f())', ['nothing']],
  ['sort and reverse change the list in place', 'let l = newList()\npush(l, 3)\npush(l, 1)\npush(l, 2)\nsort(l)\nprint(l)\nreverse(l)\nprint(l)', ['[1, 2, 3]', '[3, 2, 1]']],
  ['text length, upper and lower', 'print(textLength("Mirza"))\nprint(upper("ab"))\nprint(lower("AB"))', ['5', 'AB', 'ab']],
  ['a record prints with its fields in the written order', 'print({ b: 1, a: "x" })', ['{ b: 1, a: x }']],
  ['a bigger number than a whole counter still counts', 'let n = 0\nlet i = 0\nwhile i < 5000 {\n  n = n + i\n  i = i + 1\n}\nprint(n)', ['12497500']],
  ['clamp, min, max, sign, abs', 'print(clamp(15, 0, 10))\nprint(clamp(-3, 0, 10))\nprint(min(2, -1))\nprint(max(2, -1))\nprint(sign(-9))\nprint(abs(-2.5))', ['10', '0', '-1', '2', '-1', '2.5']],
];

for (const [name, body, want] of PRINTS) {
  test(`edge case: ${name}`, () => {
    for (const dialect of ['en', 'ur']) {
      const src = dialect === 'en' ? prog(body) : toUrdu(prog(body));
      const { vm, js } = both(src, dialect, { presses: [], frames: 0 });
      assert.equal(vm.err, null, `${dialect}: ${vm.err && vm.err.text}`);
      assert.deepEqual(vm.prints, want, `${dialect}: VM prints`);
      assert.deepEqual(js, vm, `${dialect}: the JS backend differs from the VM`);
    }
  });
}

// Mistakes. For each one: the line and column in English (worked out by hand), a piece of the
// friendly text in both languages, and the line in Roman Urdu (the column moves with the words).
const ERRORS = [
  ['dividing by zero', 'let a = 5\nlet b = 0\nprint(a / b)', 3, 9, 'Cannot divide by zero', 'Zero se divide nahi ho sakta'],
  ['modulo by zero', 'print(1 % 0)', 1, 9, 'Cannot divide by zero', 'Zero se divide nahi ho sakta'],
  ['adding a list to a number', 'let l = newList()\nprint(1 + l)', 2, 9, 'cannot join', 'nahi jod sakta'],
  ['comparing text with a number', 'print("a" < 1)', 1, 11, 'needs two numbers (or two texts)', 'do number (ya do text) chahiye'],
  ['a condition that is a number', 'if 1 {\n  print(1)\n}', 1, 4, 'I need yes or no', 'sach ya jhoot chahiye'],
  ['a field that is not there', 'let p = { x: 1 }\nprint(p.y)', 2, 9, 'no field "y"', 'field "y" nahi'],
  ['a field of a number', 'let n = 4\nprint(n.x)', 2, 9, 'is a field of a record', 'record ka field hai'],
  ['writing a missing field', 'let p = { x: 1 }\np.z = 2', 2, 3, 'no field "z"', 'field "z" nahi'],
  ['a list place that is out of range', 'let l = newList()\npush(l, 1)\nprint(at(l, 5))', 3, 7, 'outside the list', 'list se bahar'],
  ['the square root of a negative number', 'print(sqrt(-4))', 1, 7, 'needs a number of 0 or more', '0 ya usse zyada'],
  ['a wrong kind of value for a game function', 'print(abs("x"))', 1, 7, 'needs a number', 'ek number'],
  ['minus in front of text', 'print(-"a")', 1, 8, 'needs a number', 'ko number chahiye'],
  ['going too deep', 'fn down(n) {\n  return down(n + 1)\n}\nprint(down(0))', 2, 10, 'Too many functions', 'bahut gehraai'],
  ['a loop that never ends', 'let i = 0\nwhile true {\n  i = i + 1\n}', 0, 0, 'runs too long', 'bahut lamba'],
  ['a mistake inside a function is shown at its own line', 'fn f(a) {\n  let z = 0\n  return a / z\n}\nprint(f(3))', 3, 12, 'Cannot divide by zero', 'Zero se divide nahi ho sakta'],
  ['a mistake in the second round of a loop', 'let l = newList()\npush(l, 2)\npush(l, 0)\nfor v in l {\n  print(10 / v)\n}', 5, 12, 'Cannot divide by zero', 'Zero se divide nahi ho sakta'],
];

for (const [name, body, line, col, en, ur] of ERRORS) {
  test(`edge case error: ${name}`, () => {
    for (const dialect of ['en', 'ur']) {
      const src = dialect === 'en' ? prog(body) : toUrdu(prog(body));
      const { vm, js } = both(src, dialect, { presses: [], frames: 0 });
      assert.ok(vm.err, `${dialect}: an error was expected`);
      assert.ok(vm.err.text.includes(dialect === 'en' ? en : ur), `${dialect}: friendly text in the error: ${vm.err.text}`);
      assert.deepEqual(js.err, vm.err, `${dialect}: the JS backend reports the error the same way`);
      assert.deepEqual(js, vm);
      if (line > 0) {
        assert.equal(vm.err.line, hoist(body).lineMap[line], `${dialect}: error line`);
        if (dialect === 'en') assert.equal(vm.err.col, col, 'error column');
      }
    }
  });
}

// A step that runs too long must stop at the same place in both: the statement that was running.
const SLOW = [
  'let i = 0\nwhile true {\n  i = i + 1\n}',
  'let i = 0\nwhile i >= 0 {\n  i = i + 1\n  if i > 10 {\n    i = 0\n  }\n}',
  'let i = 0\nwhile true {\n  if i > 5 {\n    i = 0\n  } else {\n    i = i + 1\n  }\n}',
  'let l = newList()\nwhile true {\n  push(l, size(l) * 2 + 1)\n}',
  'let t = 0\nwhile true {\n  for k in range(0, 3) {\n    t = t + k * 2\n  }\n}',
  'let t = 0\nfor k in range(0, 50000) {\n  t = t + k\n}',
  'let p = { n: 0 }\nwhile true {\n  p.n = p.n + 1\n  if p.n > 7 {\n    continue\n  }\n}',
  'fn spin(a) {\n  while true {\n    a = a + 1\n  }\n  return a\n}\nprint(spin(1))',
  'let q = 0\nwhile true {\n  q = (q + 1) % 5\n  if q == 9 {\n    break\n  }\n}',
];
SLOW.forEach((body, n) => {
  test(`edge case error: a step that runs too long, shape ${n + 1}, stops at the same place in both`, () => {
    for (const dialect of ['en', 'ur']) {
      const src = dialect === 'en' ? prog(body) : toUrdu(prog(body));
      const { vm, js } = both(src, dialect, { presses: [], frames: 0 });
      assert.ok(vm.err && /too long|bahut lamba/.test(vm.err.text), `${dialect}: ${vm.err && vm.err.text}`);
      sameWhenTooSlow(vm, js, dialect);
    }
  });
});

test('edge case: a mistake in a Roman Urdu program names the Roman Urdu words, not the English ones', () => {
  const src = toUrdu(prog('let a = 5\nlet b = 0\nprint(a / b)'));
  const { vm } = both(src, 'ur', { presses: [], frames: 0 });
  assert.ok(vm.err.text.includes('Zero se divide'));
  assert.ok(!vm.err.text.includes('Cannot divide'));
});
