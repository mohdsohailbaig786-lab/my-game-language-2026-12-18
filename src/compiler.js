// Step 4: syntax tree -> bytecode. A chunk is a flat list of [op, a, b] triples
// plus one source line per triple, so runtime errors can point at a line.

import { OP_OF } from './ops.js';

export const OP = {
  CONST: 0, LOADL: 1, STOREL: 2, LOADG: 3, STOREG: 4, BIN: 5, NEG: 6, NOT: 7,
  CHK: 8, JF: 9, JFK: 10, JTK: 11, JMP: 12, CALLU: 13, CALLH: 14, RET: 15, POP: 16,
  GETF: 17, SETF: 18, MKREC: 19, SWITCH: 20,
};

// Operator names used by the BIN instruction (the operand is an index here).
export const OPNAMES = ['ADD', 'SUB', 'MUL', 'DIV', 'MOD', 'EQ', 'NE', 'LT', 'LE', 'GT', 'GE'];

function emitter() {
  const code = [];
  const lines = [];
  const cols = [];
  // The position of the statement that owns each instruction (used when a step runs too long).
  const slines = [];
  const scols = [];
  let line = 0;
  let col = 0;
  let sline = 0;
  let scol = 0;
  return {
    code,
    lines,
    cols,
    slines,
    scols,
    // Sets the position of the statement being written.
    setStmt(n, c) {
      if (n) {
        sline = n;
        scol = c || 0;
      }
    },
    // Sets the source position (line and column) for the instructions emitted next.
    setPos(n, c) {
      if (n) {
        line = n;
        col = c || 0;
      }
    },
    emit(op, a = 0, b = 0) {
      code.push(op, a, b);
      lines.push(line);
      cols.push(col);
      slines.push(sline);
      scols.push(scol);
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

  // Record field names are kept in one table, so each name is stored once.
  const fieldNames = [];
  const fieldIndex = new Map();
  const fieldOf = (name) => {
    if (!fieldIndex.has(name)) {
      fieldIndex.set(name, fieldNames.length);
      fieldNames.push(name);
    }
    return fieldIndex.get(name);
  };
  // Each record literal has a shape: the list of its field names, in the order written.
  const shapes = [];

  function genExpr(e, E) {
    E.setPos(e.line, e.col);
    switch (e.t) {
      case 'Record': {
        for (const f of e.fields) genExpr(f.value, E);
        E.setPos(e.line, e.col);
        shapes.push(e.fields.map((f) => f.name));
        E.emit(OP.MKREC, shapes.length - 1, e.fields.length);
        return;
      }
      case 'Field':
        genExpr(e.obj, E);
        E.setPos(e.line, e.col);
        E.emit(OP.GETF, fieldOf(e.name));
        return;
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
        E.setPos(e.line, e.col);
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
        // The call itself points at the function name, not at the last argument.
        E.setPos(e.line, e.col);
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

  // The loops being written, innermost last. break and continue jump to the places recorded here.
  const loops = [];

  // A step that runs too long is reported at the innermost loop around the statement, or at the
  // statement itself when it is not in a loop.
  function stmtPos(E, s) {
    const at = loops.length ? loops[loops.length - 1].at : s;
    E.setStmt(at.line, at.col);
  }

  function genStmts(list, E) {
    for (const s of list) genStmt(s, E);
  }

  function genStmt(s, E) {
    E.setPos(s.line, s.col);
    stmtPos(E, s);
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
        stmtPos(E, s);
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
        const loop = { breaks: [], continues: [], at: s };
        loops.push(loop);
        stmtPos(E, s);
        genExpr(s.cond, E);
        const jf = E.emit(OP.JF, 0);
        genStmts(s.body, E);
        // "continue" lands here, just before the step, so the step still runs.
        const cont = E.here();
        for (const at of loop.continues) E.patch(at, cont);
        stmtPos(E, s);
        genStmts(s.step, E);
        stmtPos(E, s);
        E.emit(OP.JMP, top);
        loops.pop();
        E.patch(jf, E.here());
        for (const at of loop.breaks) E.patch(at, E.here());
        return;
      }
      case 'Break':
        loops[loops.length - 1].breaks.push(E.emit(OP.JMP, 0));
        return;
      case 'Continue':
        loops[loops.length - 1].continues.push(E.emit(OP.JMP, 0));
        return;
      case 'SetField':
        genExpr(s.obj, E);
        genExpr(s.value, E);
        E.setPos(s.line, s.col);
        E.emit(OP.SETF, fieldOf(s.name));
        return;
      case 'Switch':
        E.emit(OP.SWITCH, s.index);
        return;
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
    return { code: E.code, lines: E.lines, cols: E.cols, slines: E.slines, scols: E.scols, nslots };
  }

  const main = chunk(
    prog.body.filter((s) => s.t !== 'Fn'),
    res.topNslots,
  );
  const fns = res.fns.map((f) => ({ name: f.name, arity: f.params.length, ...chunk(f.body, f.nslots) }));
  // Top-level handlers have scene null and run on every screen. Scene handlers run only on their scene.
  const handlers = prog.handlers
    .filter((h) => h.kind !== 'enter')
    .map((h) => ({ kind: h.kind, key: h.key, scene: h.scene === undefined ? null : h.scene, ...chunk(h.body, h.nslots) }));
  // One enter block per scene (or null), in scene order.
  const enters = prog.scenes.map((sc) => {
    const h = prog.handlers.find((x) => x.kind === 'enter' && x.scene === sc.index);
    return h ? chunk(h.body, h.nslots) : null;
  });

  return {
    consts,
    hosts,
    shapes,
    fieldNames,
    main,
    fns,
    handlers,
    sceneNames: prog.scenes.map((sc) => sc.name),
    enters,
    globalCount: res.globalCount,
    globalNames: res.globalNames,
    warnings: res.warnings,
  };
}
