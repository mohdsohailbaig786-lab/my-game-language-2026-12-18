// JavaScript backend: a Mirza program becomes one JavaScript module with the same behaviour as
// the VM. The syntax tree is walked in the same order as the bytecode compiler, so every
// runtime error gets the same line and column the VM would give. The operators, records and
// game calls are the same functions the VM uses (ops.js and game.js), so the two cannot drift.
//
// The module exports build(deps, host). deps = { O, getField, setField, MgError } and host is
// the Game. build() returns an object with the same shape the VM has: runMain(), event(),
// sceneName(), p.globalNames and globals, so the Game and the page code work with either one.

import { lex } from './lexer.js';
import { parse } from './parser.js';
import { resolve } from './resolver.js';
import { compile } from './compiler.js';
import { BUILTINS } from './game.js';
import { OP_OF } from './ops.js';

// Same step budget and call depth as the VM (see vm.js).
export const MAX_STEPS = 200000;
export const MAX_DEPTH = 200;

const jsStr = (s) => JSON.stringify(s);

function numLit(v) {
  if (Number.isNaN(v)) return 'NaN';
  if (v === Infinity) return 'Infinity';
  if (v === -Infinity) return '-Infinity';
  return Object.is(v, -0) ? '-0' : String(v);
}

// Roughly how many VM steps an expression takes, so loops count their steps close to the VM.
function costOf(e) {
  switch (e.t) {
    case 'Unary': return 1 + costOf(e.expr);
    case 'Bin': return 1 + costOf(e.left) + costOf(e.right);
    case 'Logic': return 2 + costOf(e.left) + costOf(e.right);
    case 'Call': return 1 + e.args.reduce((n, a) => n + costOf(a), 0);
    case 'Field': return 1 + costOf(e.obj);
    case 'Record': return 1 + e.fields.reduce((n, f) => n + costOf(f.value), 0);
    default: return 1;
  }
}

// Helpers written into every generated module. They are the same for every program.
const RUNTIME = `
  function locate(e, p) {
    if (e instanceof MgError) {
      if (!e.lang) e.lang = DIALECT;
      if (!e.line) {
        e.line = POS[p][0];
        e.col = POS[p][1];
      }
    }
    return e;
  }
  function stepsError() {
    return new MgError({ en: 'This step runs too long in one go. Check that every while loop can end', ur: 'Ek step bahut lamba chal gaya. Check karein ki har while loop khatam ho sakta hai' });
  }
  function deepError() {
    return new MgError({ en: 'Too many functions are called inside each other. Check for a fn that calls itself forever', ur: 'Functions ek doosre ke andar bahut gehraai tak ja rahe hain. Check karein ki koi kaam khud ko bar bar call na kare' });
  }
  function hopsError() {
    return new MgError({ en: 'The screens keep switching to each other. Check that a "switch" is not run again and again', ur: 'Manzarein bar bar ek doosre par badal rahi hain. Check karein ki "badlo" bar bar na chal raha ho' });
  }
  function tk(n, p) {
    budget -= n;
    if (budget < 0) throw locate(stepsError(), p);
  }
  function ck(v, p) {
    try { return O.CHK(v); } catch (e) { throw locate(e, p); }
  }
  function un(fn, a, p) {
    try { return fn(a); } catch (e) { throw locate(e, p); }
  }
  function bin(fn, a, b, p) {
    try { return fn(a, b); } catch (e) { throw locate(e, p); }
  }
  function gf(o, name, p) {
    try { return getField(o, name); } catch (e) { throw locate(e, p); }
  }
  function sf(o, name, v, p) {
    try { setField(o, name, v); } catch (e) { throw locate(e, p); }
  }
  function hc(name, args, p) {
    try { return host.call(name, args); } catch (e) { throw locate(e, p); }
  }
  function mk(shape, vals) {
    const r = Object.create(null);
    const names = SHAPES[shape];
    for (let i = 0; i < names.length; i++) r[names[i]] = vals[i];
    return r;
  }
  function runExec(fn) {
    budget = MAX_STEPS;
    depth = 1;
    return fn();
  }
  function applyPending() {
    let hops = 0;
    while (pending !== null) {
      hops++;
      if (hops > 50) {
        const e = hopsError();
        e.lang = DIALECT;
        throw e;
      }
      const to = pending;
      pending = null;
      scene = to;
      if (host.clearParticles) host.clearParticles();
      const en = ENTERS[to];
      if (en) runExec(en);
    }
  }
  function runMain() {
    runExec(main);
    if (scene < 0 && pending === null && ENTERS.length > 0) pending = 0;
    applyPending();
  }
  function event(kind, key) {
    const from = scene;
    for (const h of HANDLERS) {
      if (h.kind !== kind) continue;
      if (kind === 'key' && h.key !== key) continue;
      if (h.scene !== null && h.scene !== scene) continue;
      runExec(h.run);
      applyPending();
      if (scene !== from) break;
    }
  }
`;

// Returns the JavaScript source text of the program. Use loadJs() to turn it into a backend object.
export function compileToJs(src, { dialect = 'en' } = {}) {
  const tokens = lex(src, dialect);
  const ast = parse(tokens);
  const res = resolve(ast, BUILTINS);
  // The bytecode compiler is run too, so the same checks and the same errors come out as the VM path.
  compile(ast, res);
  return generate(ast, res, dialect);
}

function generate(prog, res, dialect) {
  // Positions are kept in one table; each instruction that can fail refers to its entry.
  const posList = [];
  const posIdx = new Map();
  const posFor = (line, col) => {
    const key = `${line}:${col}`;
    if (!posIdx.has(key)) {
      posIdx.set(key, posList.length);
      posList.push([line, col]);
    }
    return posIdx.get(key);
  };
  // The current position, moved exactly where the compiler's emitter moves it.
  let pos = [0, 0];
  const setPos = (n, c) => {
    if (n) pos = [n, c || 0];
  };
  const here = () => posFor(pos[0], pos[1]);
  const shapes = [];
  // Loops being written (innermost last) and a counter that makes each loop's labels unique.
  const loops = [];
  let loopIds = 0;

  function expr(e) {
    setPos(e.line, e.col);
    switch (e.t) {
      case 'Record': {
        const vals = e.fields.map((f) => expr(f.value));
        setPos(e.line, e.col);
        shapes.push(e.fields.map((f) => f.name));
        return `mk(${shapes.length - 1}, [${vals.join(', ')}])`;
      }
      case 'Field': {
        const o = expr(e.obj);
        setPos(e.line, e.col);
        return `gf(${o}, ${jsStr(e.name)}, ${here()})`;
      }
      case 'Num':
        return numLit(e.value);
      case 'Str':
        return jsStr(e.value);
      case 'Bool':
        return String(e.value);
      case 'Var':
        return e.ref.kind === 'local' ? `l${e.ref.slot}` : `g${e.ref.index}`;
      case 'Unary': {
        const x = expr(e.expr);
        return `un(O.${e.op === '-' ? 'NEG' : 'NOT'}, ${x}, ${here()})`;
      }
      case 'Bin': {
        const l = expr(e.left);
        const r = expr(e.right);
        setPos(e.line, e.col);
        return `bin(O.${OP_OF[e.op]}, ${l}, ${r}, ${here()})`;
      }
      case 'Logic': {
        // Short-circuit, with the same checks the VM makes on each side.
        const l = expr(e.left);
        const p1 = here();
        const r = expr(e.right);
        const p2 = here();
        return e.op === 'and'
          ? `(ck(${l}, ${p1}) ? ck(${r}, ${p2}) : false)`
          : `(ck(${l}, ${p1}) ? true : ck(${r}, ${p2}))`;
      }
      case 'Call': {
        const args = e.args.map((a) => expr(a));
        setPos(e.line, e.col);
        if (e.callKind === 'user') return `f${e.fnIndex}(${[here(), ...args].join(', ')})`;
        return `hc(${jsStr(e.name)}, [${args.join(', ')}], ${here()})`;
      }
      default:
        throw new Error(`internal: unknown expression ${e.t}`);
    }
  }

  const target = (ref) => (ref.kind === 'local' ? `l${ref.slot}` : `g${ref.index}`);

  function stmt(s) {
    setPos(s.line, s.col);
    // The step counter reports the position of the statement that started the loop or branch.
    const p0 = here();
    const T = (n) => `tk(${n}, ${p0});\n`;
    switch (s.t) {
      case 'Let':
      case 'Assign': {
        const v = expr(s.init || s.value);
        return `${T(costOf(s.init || s.value) + 1)}${target(s.ref)} = ${v};`;
      }
      case 'If': {
        const c = expr(s.cond);
        const p = here();
        const th = stmts(s.then);
        const body = s.else
          ? `if (ck(${c}, ${p})) {\n${th}\n} else {\n${stmts(s.else)}\n}`
          : `if (ck(${c}, ${p})) {\n${th}\n}`;
        return `${T(costOf(s.cond) + 1)}${body}`;
      }
      case 'While': {
        const c = expr(s.cond);
        const p = here();
        // Two labels per loop: L for break (leaves the loop), C for continue (leaves the body only,
        // so the step still runs).
        const id = ++loopIds;
        loops.push(id);
        const inner = `${T(costOf(s.cond) + 2)}${stmts(s.body)}`;
        const after = stmts(s.step);
        loops.pop();
        return `L${id}: while (ck(${c}, ${p})) {\nC${id}: {\n${inner}\n}\n${after}\n}`;
      }
      case 'Break':
        return `${T(1)}break L${loops[loops.length - 1]};`;
      case 'Continue':
        return `${T(1)}break C${loops[loops.length - 1]};`;
      case 'SetField': {
        const o = expr(s.obj);
        const v = expr(s.value);
        setPos(s.line, s.col);
        return `${T(costOf(s.obj) + costOf(s.value) + 1)}sf(${o}, ${jsStr(s.name)}, ${v}, ${here()});`;
      }
      case 'Switch':
        return `${T(1)}pending = ${s.index};`;
      case 'Return': {
        if (!s.value) return `${T(1)}return undefined;`;
        const v = expr(s.value);
        return `${T(costOf(s.value) + 1)}return ${v};`;
      }
      case 'Block':
        return stmts(s.body);
      case 'ExprStmt': {
        const v = expr(s.expr);
        return `${T(costOf(s.expr) + 1)}${v};`;
      }
      default:
        throw new Error(`internal: unknown statement ${s.t}`);
    }
  }

  function stmts(list) {
    return list.map((s) => stmt(s)).join('\n');
  }

  // One body (main, a fn, a handler or an enter block). Each starts with no position, like the emitter.
  function body(list, nslots, firstLocal) {
    pos = [0, 0];
    const code = stmts(list);
    const decl = [];
    for (let i = firstLocal; i < nslots; i++) decl.push(`l${i}`);
    return `${decl.length ? `let ${decl.join(', ')};\n` : ''}${code}\nreturn undefined;`;
  }

  const mainCode = body(prog.body.filter((s) => s.t !== 'Fn'), res.topNslots, 0);

  const fnCode = res.fns.map((f, i) => {
    const params = f.params.map((_, i) => `, l${i}`).join('');
    const code = body(f.body, f.nslots, f.params.length);
    return `function f${i}(sp${params}) {
  if (depth >= MAX_DEPTH) throw locate(deepError(), sp);
  depth++;
  try {
${code}
  } finally {
    depth--;
  }
}`;
  });

  // Top-level handlers run on every screen (scene null). Scene handlers run only on their scene.
  const handlerList = prog.handlers.filter((h) => h.kind !== 'enter');
  const handlerFns = handlerList.map((h, i) => `function h${i}() {\n${body(h.body, h.nslots, 0)}\n}`);
  const HANDLERS = handlerList.map((h, i) => {
    const scene = h.scene === undefined ? 'null' : String(h.scene);
    const key = h.kind === 'key' ? jsStr(h.key) : 'null';
    return `{ kind: ${jsStr(h.kind)}, key: ${key}, scene: ${scene}, run: h${i} }`;
  });

  // One enter block per scene, in scene order (or null when the scene has none).
  const enterFns = [];
  const ENTERS = prog.scenes.map((sc) => {
    const h = prog.handlers.find((x) => x.kind === 'enter' && x.scene === sc.index);
    if (!h) return 'null';
    enterFns.push(`function e${sc.index}() {\n${body(h.body, h.nslots, 0)}\n}`);
    return `e${sc.index}`;
  });

  const globalDecl = [];
  for (let i = 0; i < res.globalCount; i++) globalDecl.push(`g${i}`);
  const globalsGetter = globalDecl.length ? `let ${globalDecl.map((g) => `${g} = undefined`).join(', ')};` : '';

  return `// Mirza program compiled to JavaScript. Generated code: do not edit by hand.
const DIALECT = ${jsStr(dialect)};
const GLOBAL_NAMES = ${JSON.stringify(res.globalNames)};
const SCENE_NAMES = ${JSON.stringify(prog.scenes.map((sc) => sc.name))};
const SHAPES = ${JSON.stringify(shapes)};
const POS = ${JSON.stringify(posList)};
const MAX_STEPS = ${MAX_STEPS};
const MAX_DEPTH = ${MAX_DEPTH};

function build(deps, host) {
  const { O, getField, setField, MgError } = deps;
  let budget = 0;
  let depth = 1;
  let scene = -1;
  let pending = null;
  ${globalsGetter}
  function main() {
${mainCode}
  }
${RUNTIME}
${fnCode.join('\n')}
${handlerFns.join('\n')}
${enterFns.join('\n')}
  const HANDLERS = [${HANDLERS.join(', ')}];
  const ENTERS = [${ENTERS.join(', ')}];
  return {
    p: { globalNames: GLOBAL_NAMES, dialect: DIALECT, sceneNames: SCENE_NAMES },
    get globals() { return [${globalDecl.join(', ')}]; },
    get scene() { return scene; },
    sceneName() { return scene < 0 ? '' : SCENE_NAMES[scene]; },
    runMain,
    event,
  };
}
`;
}
