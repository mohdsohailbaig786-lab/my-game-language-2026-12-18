// Step 4: syntax tree -> bytecode. A chunk is a flat list of [op, a, b] triples
// plus one source line per triple, so runtime errors can point at a line.

import { OP_OF } from './ops.js';

export const OP = {
  CONST: 0, LOADL: 1, STOREL: 2, LOADG: 3, STOREG: 4, BIN: 5, NEG: 6, NOT: 7,
  CHK: 8, JF: 9, JFK: 10, JTK: 11, JMP: 12, CALLU: 13, CALLH: 14, RET: 15, POP: 16,
};

// Operator names used by the BIN instruction (the operand is an index here).
export const OPNAMES = ['ADD', 'SUB', 'MUL', 'DIV', 'MOD', 'EQ', 'NE', 'LT', 'LE', 'GT', 'GE'];

function emitter() {
  const code = [];
  const lines = [];
  let line = 0;
  return {
    code,
    lines,
    setLine(n) {
      if (n) line = n;
    },
    emit(op, a = 0, b = 0) {
      code.push(op, a, b);
      lines.push(line);
      return code.length - 3;
    },
    here() {
      return code.length;
    },
    patch(at, target) {
      code[at + 1] = target;
    },
  };
}

export function compile(prog, res) {
  const consts = [];
  const constIndex = new Map();
  const konst = (v) => {
    const key = `${typeof v}:${String(v)}`;
    if (!constIndex.has(key)) {
      constIndex.set(key, consts.length);
      consts.push(v);
    }
    return constIndex.get(key);
  };

  const hosts = [];
  const hostIndex = new Map();
  const hostOf = (name) => {
    if (!hostIndex.has(name)) {
      hostIndex.set(name, hosts.length);
      hosts.push(name);
    }
    return hostIndex.get(name);
  };

  function genExpr(e, E) {
    E.setLine(e.line);
    switch (e.t) {
      case 'Num':
      case 'Str':
      case 'Bool':
        E.emit(OP.CONST, konst(e.value));
        return;
      case 'Var':
        if (e.ref.kind === 'local') E.emit(OP.LOADL, e.ref.slot);
        else E.emit(OP.LOADG, e.ref.index);
        return;
      case 'Unary':
        genExpr(e.expr, E);
        E.emit(e.op === '-' ? OP.NEG : OP.NOT);
        return;
      case 'Bin':
        genExpr(e.left, E);
        genExpr(e.right, E);
        E.emit(OP.BIN, OPNAMES.indexOf(OP_OF[e.op]));
        return;
      case 'Logic': {
        // Short-circuit: the right side runs only when the left side did not decide the answer.
        genExpr(e.left, E);
        const at = E.emit(e.op === 'and' ? OP.JFK : OP.JTK, 0);
        genExpr(e.right, E);
        E.emit(OP.CHK);
        E.patch(at, E.here());
        return;
      }
      case 'Call':
        for (const a of e.args) genExpr(a, E);
        if (e.callKind === 'user') E.emit(OP.CALLU, e.fnIndex, e.args.length);
        else E.emit(OP.CALLH, hostOf(e.name), e.args.length);
        return;
      default:
        throw new Error(`internal: unknown expression ${e.t}`);
    }
  }

  function store(ref, E) {
    if (ref.kind === 'local') E.emit(OP.STOREL, ref.slot);
    else E.emit(OP.STOREG, ref.index);
  }

  function genStmts(list, E) {
    for (const s of list) genStmt(s, E);
  }

  function genStmt(s, E) {
    E.setLine(s.line);
    switch (s.t) {
      case 'Let':
        genExpr(s.init, E);
        store(s.ref, E);
        return;
      case 'Assign':
        genExpr(s.value, E);
        store(s.ref, E);
        return;
      case 'If': {
        genExpr(s.cond, E);
        const jf = E.emit(OP.JF, 0);
        genStmts(s.then, E);
        if (s.else) {
          const jmp = E.emit(OP.JMP, 0);
          E.patch(jf, E.here());
          genStmts(s.else, E);
          E.patch(jmp, E.here());
        } else {
          E.patch(jf, E.here());
        }
        return;
      }
      case 'While': {
        const top = E.here();
        genExpr(s.cond, E);
        const jf = E.emit(OP.JF, 0);
        genStmts(s.body, E);
        E.emit(OP.JMP, top);
        E.patch(jf, E.here());
        return;
      }
      case 'Return':
        if (s.value) genExpr(s.value, E);
        else E.emit(OP.CONST, konst(undefined));
        E.emit(OP.RET);
        return;
      case 'Block':
        genStmts(s.body, E);
        return;
      case 'ExprStmt':
        genExpr(s.expr, E);
        E.emit(OP.POP);
        return;
      default:
        throw new Error(`internal: unknown statement ${s.t}`);
    }
  }

  function chunk(body, nslots) {
    const E = emitter();
    genStmts(body, E);
    E.emit(OP.CONST, konst(undefined));
    E.emit(OP.RET);
    return { code: E.code, lines: E.lines, nslots };
  }

  const main = chunk(
    prog.body.filter((s) => s.t !== 'Fn'),
    res.topNslots,
  );
  const fns = res.fns.map((f) => ({ name: f.name, arity: f.params.length, ...chunk(f.body, f.nslots) }));
  const handlers = prog.handlers.map((h) => ({ kind: h.kind, key: h.key, ...chunk(h.body, h.nslots) }));

  return {
    consts,
    hosts,
    main,
    fns,
    handlers,
    globalCount: res.globalCount,
    globalNames: res.globalNames,
    warnings: res.warnings,
  };
}
