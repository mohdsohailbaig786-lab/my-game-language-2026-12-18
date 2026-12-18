import { FOREIGN_WORDS } from './keywords.js';
// Step 3: scopes. Finds undefined names (error, with a "did you mean"), gives every
// variable a slot, and collects warnings for values that are set but never read.

import { MgError, suggest } from './errors.js';

// builtins: Map of built-in name -> number of values it takes.
export function resolve(prog, builtins) {
  const warnings = [];
  const globals = new Map(); // name -> { index, used, declared, node }
  const fns = new Map(); // name -> fn node (node.index is its position)
  const fnList = [];

  const err = (message, node, hint = null) => {
    throw new MgError(message, { line: node.line, col: node.col, hint });
  };
  const warn = (message, node) => warnings.push({ message: message.en, ur: message.ur, line: node.line, col: node.col });
  const taken = (name) => globals.has(name) || fns.has(name) || builtins.has(name);

  // Scene names live in their own list. They are not variables, so "play" can be a scene and a value name.
  const sceneByName = new Map();
  for (const sc of prog.scenes) {
    if (sceneByName.has(sc.name)) err({ en: `The scene "${sc.name}" is written twice`, ur: `Manzar "${sc.name}" do baar likha gaya hai` }, sc);
    sceneByName.set(sc.name, sc);
  }

  let globalCount = 0;
  for (const s of prog.body) {
    if (s.t === 'Let') {
      if (taken(s.name)) err({ en: `"${s.name}" is already used`, ur: `"${s.name}" pehle se use ho chuka hai` }, s);
      globals.set(s.name, { index: globalCount++, used: false, declared: false, node: s });
    } else if (s.t === 'Fn') {
      if (taken(s.name)) err({ en: `"${s.name}" is already used`, ur: `"${s.name}" pehle se use ho chuka hai` }, s);
      s.index = fnList.length;
      fnList.push(s);
      fns.set(s.name, s);
    }
  }

  const visibleNames = (ctx) => {
    const names = [...globals.keys(), ...fns.keys()];
    for (const scope of ctx.scopes) names.push(...scope.keys());
    return names;
  };

  function declare(ctx, name, node) {
    const scope = ctx.scopes[ctx.scopes.length - 1];
    if (scope.has(name)) err({ en: `"${name}" is already set in this block`, ur: `"${name}" is block mein pehle se set hai` }, node);
    const binding = { name, slot: ctx.nslots++, used: false, node };
    scope.set(name, binding);
    return binding;
  }

  function lookupVar(name, ctx, node, read) {
    for (let i = ctx.scopes.length - 1; i >= 0; i--) {
      const b = ctx.scopes[i].get(name);
      if (b) {
        if (read) b.used = true;
        return { kind: 'local', slot: b.slot, constant: !!b.node.constant };
      }
    }
    const g = globals.get(name);
    if (g) {
      if (ctx.top && !g.declared) err({ en: `"${name}" is used before it is set`, ur: `"${name}" set hone se pehle use ho raha hai` }, node);
      if (read) g.used = true;
      return { kind: 'global', index: g.index, constant: !!g.node.constant };
    }
    if (FOREIGN_WORDS.has(name)) err(FOREIGN_WORDS.get(name)(name), node);
    return err({ en: `"${name}" is not defined`, ur: `"${name}" pehle define nahi hua` }, node, suggest(name, visibleNames(ctx)));
  }

  function resolveBlock(list, ctx) {
    ctx.scopes.push(new Map());
    for (const s of list) resolveStmt(s, ctx);
    const scope = ctx.scopes.pop();
    for (const b of scope.values()) {
      if (!b.used && !b.name.startsWith('_')) warn({ en: `"${b.name}" is set but never used`, ur: `"${b.name}" set kiya gaya hai, lekin kabhi use nahi hua` }, b.node);
    }
  }

  function resolveStmt(s, ctx) {
    switch (s.t) {
      case 'Let': {
        resolveExpr(s.init, ctx);
        if (ctx.top && ctx.scopes.length === 0) {
          const g = globals.get(s.name);
          g.declared = true;
          s.ref = { kind: 'global', index: g.index };
        } else {
          s.ref = { kind: 'local', slot: declare(ctx, s.name, s).slot };
        }
        return;
      }
      case 'Assign':
        s.ref = lookupVar(s.name, ctx, s, false);
        if (s.ref.constant) {
          err({ en: `"${s.name}" is a constant (set with "const") and cannot get a new value`, ur: `"${s.name}" pakka (const) hai, is ki value nayi nahi ho sakti` }, s);
        }
        resolveExpr(s.value, ctx);
        return;
      case 'SetField':
        resolveExpr(s.obj, ctx);
        resolveExpr(s.value, ctx);
        return;
      case 'Switch': {
        const sc = sceneByName.get(s.name);
        if (!sc) err({ en: `There is no scene named "${s.name}"`, ur: `"${s.name}" naam ka koi manzar nahi hai` }, s, suggest(s.name, [...sceneByName.keys()]));
        s.index = sc.index;
        return;
      }
      case 'Fn':
        return err({ en: 'A "fn" can only be written at the top of the file, not inside a block', ur: '"kaam" sirf file ke top par likha ja sakta hai, block ke andar nahi' }, s);
      case 'If':
        resolveExpr(s.cond, ctx);
        resolveBlock(s.then, ctx);
        if (s.else) resolveBlock(s.else, ctx);
        return;
      case 'While':
        resolveExpr(s.cond, ctx);
        ctx.loops++;
        resolveBlock(s.body, ctx);
        // The step (the index bump of a "for" loop) runs after the body and when "continue" is used.
        for (const st of s.step) resolveStmt(st, ctx);
        ctx.loops--;
        return;
      case 'Break':
        if (ctx.loops === 0) err({ en: '"break" only works inside a loop (while or for)', ur: '"bahar" sirf loop ke andar chalta hai (jabtak ya dohrao)' }, s);
        return;
      case 'Continue':
        if (ctx.loops === 0) err({ en: '"continue" only works inside a loop (while or for)', ur: '"aage" sirf loop ke andar chalta hai (jabtak ya dohrao)' }, s);
        return;
      case 'Block':
        resolveBlock(s.body, ctx);
        return;
      case 'Return':
        if (!ctx.isFn) err({ en: '"return" only works inside a fn', ur: '"wapas" sirf kaam ke andar chalta hai' }, s);
        if (s.value) resolveExpr(s.value, ctx);
        return;
      case 'ExprStmt':
        resolveExpr(s.expr, ctx);
        return;
      default:
        return undefined;
    }
  }

  function resolveExpr(e, ctx) {
    switch (e.t) {
      case 'Num':
      case 'Str':
      case 'Bool':
        return;
      case 'Var':
        e.ref = lookupVar(e.name, ctx, e, true);
        return;
      case 'Unary':
        resolveExpr(e.expr, ctx);
        return;
      case 'Bin':
      case 'Logic':
        resolveExpr(e.left, ctx);
        resolveExpr(e.right, ctx);
        return;
      case 'Record':
        for (const f of e.fields) resolveExpr(f.value, ctx);
        return;
      case 'Field':
        resolveExpr(e.obj, ctx);
        return;
      case 'Call': {
        for (const a of e.args) resolveExpr(a, ctx);
        if (fns.has(e.name)) {
          const f = fns.get(e.name);
          f.used = true;
          e.callKind = 'user';
          e.fnIndex = f.index;
          if (f.params.length !== e.args.length) {
            err({ en: `"${e.name}" needs ${f.params.length} value(s), but you gave ${e.args.length}`, ur: `"${e.name}" ko ${f.params.length} value chahiye, lekin aapne ${e.args.length} di` }, e);
          }
          return;
        }
        if (builtins.has(e.name)) {
          const arity = builtins.get(e.name);
          if (arity !== e.args.length) {
            err({ en: `"${e.name}" needs ${arity} value(s), but you gave ${e.args.length}`, ur: `"${e.name}" ko ${arity} value chahiye, lekin aapne ${e.args.length} di` }, e);
          }
          e.callKind = 'host';
          return;
        }
        if (FOREIGN_WORDS.has(e.name)) err(FOREIGN_WORDS.get(e.name)(e.name), e);
        return err({ en: `Function "${e.name}" is not defined`, ur: `Function "${e.name}" define nahi hua` }, e, suggest(e.name, [...fns.keys(), ...builtins.keys()]));
      }
      default:
        return undefined;
    }
  }

  const topCtx = { top: true, isFn: false, scopes: [], nslots: 0, loops: 0 };
  for (const s of prog.body) {
    if (s.t !== 'Fn') resolveStmt(s, topCtx);
  }

  for (const f of fnList) {
    const ctx = { top: false, isFn: true, scopes: [new Map()], nslots: 0, loops: 0 };
    for (const pm of f.params) declare(ctx, pm.name, pm);
    resolveBlock(f.body, ctx);
    f.nslots = ctx.nslots;
  }

  for (const h of prog.handlers) {
    const ctx = { top: false, isFn: true, scopes: [new Map()], nslots: 0, loops: 0 };
    resolveBlock(h.body, ctx);
    h.nslots = ctx.nslots;
  }

  for (const [name, g] of globals) {
    if (!g.used && !name.startsWith('_')) warn({ en: `"${name}" is set but never used`, ur: `"${name}" set kiya gaya hai, lekin kabhi use nahi hua` }, g.node);
  }
  for (const f of fnList) {
    if (!f.used && !f.name.startsWith('_')) warn({ en: `function "${f.name}" is never called`, ur: `function "${f.name}" kabhi call nahi hota` }, f);
  }

  const globalNames = [];
  for (const [name, g] of globals) globalNames[g.index] = name;

  return {
    warnings,
    fns: fnList,
    globalCount,
    globalNames,
    topNslots: topCtx.nslots,
  };
}
