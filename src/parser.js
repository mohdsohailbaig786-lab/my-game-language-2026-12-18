// Step 2: tokens -> syntax tree. Expressions use a Pratt (precedence climbing) parser.
// Statements do not need semicolons: a new line or a new keyword starts the next one.

import { MgError } from './errors.js';

const PREC = { or: 1, and: 2, '==': 3, '!=': 3, '<': 4, '<=': 4, '>': 4, '>=': 4, '+': 5, '-': 5, '*': 6, '/': 6, '%': 6 };
const UNARY_PREC = 7;

export function parse(tokens) {
  let p = 0;
  let loopCount = 0;
  const handlers = [];
  const scenes = [];
  const cur = () => tokens[p];
  const peekAt = (k) => tokens[Math.min(p + k, tokens.length - 1)];
  const isOp = (v, t = cur()) => t.type === 'op' && t.value === v;
  const isKw = (v, t = cur()) => t.type === 'kw' && t.value === v;
  const next = () => tokens[p++];
  const describe = (t) => {
    if (t.type === 'eof') return 'the end of the file';
    if (t.type === 'str') return `the text ${t.text}`;
    if (t.type === 'num') return `the number ${t.value}`;
    return `"${t.text}"`;
  };
  const fail = (message, t = cur(), hint = null) => {
    throw new MgError(message, { line: t.line, col: t.col, hint });
  };
  const expectOp = (v) => {
    if (!isOp(v)) fail(`I expected "${v}" here but found ${describe(cur())}`);
    return next();
  };
  const expectId = (what) => {
    if (cur().type !== 'id') fail(`I expected ${what} here but found ${describe(cur())}`);
    return next();
  };
  const node = (t, props) => ({ ...props, line: t.line, col: t.col });

  function parseBlock() {
    const open = expectOp('{');
    const body = [];
    while (!isOp('}')) {
      if (cur().type === 'eof') fail('This block is not closed. Add a "}" after its last line', open);
      body.push(parseStmt());
    }
    next();
    return body;
  }

  function parseIf() {
    const t = next();
    const cond = parseExpr(0);
    const then = parseBlock();
    let els = null;
    if (isKw('else')) {
      next();
      els = isKw('if') ? [parseIf()] : parseBlock();
    }
    return node(t, { t: 'If', cond, then, else: els });
  }

  function parseFn() {
    const t = next();
    const nameTok = expectId('a name for the fn after "fn"');
    expectOp('(');
    const params = [];
    if (!isOp(')')) {
      for (;;) {
        const pt = expectId('a parameter name');
        params.push({ name: pt.value, line: pt.line, col: pt.col });
        if (!isOp(',')) break;
        next();
      }
    }
    expectOp(')');
    const body = parseBlock();
    return node(t, { t: 'Fn', name: nameTok.value, params, body });
  }

  // "for item in list { ... }" is a loop over a list. It is written out as a block with a
  // hidden list, a hidden index and a while loop, so the rest of the pipeline needs no new parts.
  // The hidden names have a space in them, so no program can write them.
  function parseFor() {
    const t = next();
    const item = expectId('a name for each item after "for"');
    if (!isKw('in')) fail(`After "${item.text}" I expected "in". Example: for ${item.text} in list { ... }`);
    next();
    const listExpr = parseExpr(0);
    const body = parseBlock();
    loopCount++;
    const listName = `(list ${loopCount})`;
    const indexName = `(index ${loopCount})`;
    const at = (props) => node(t, props);
    const name = (n) => at({ t: 'Var', name: n });
    const num = (v) => at({ t: 'Num', value: v });
    const bump = at({ t: 'Assign', name: indexName, value: at({ t: 'Bin', op: '+', left: name(indexName), right: num(1) }) });
    const pick = at({ t: 'Let', name: item.value, init: at({ t: 'Call', name: 'at', args: [name(listName), name(indexName)] }) });
    const more = at({
      t: 'While',
      cond: at({ t: 'Bin', op: '<', left: name(indexName), right: at({ t: 'Call', name: '_loopSize', args: [name(listName)] }) }),
      body: [pick, ...body, bump],
    });
    return at({
      t: 'Block',
      body: [at({ t: 'Let', name: listName, init: listExpr }), at({ t: 'Let', name: indexName, init: num(0) }), more],
    });
  }

  // { name: value, name: value } makes a record. Fields keep the order they are written in.
  function parseRecord(open) {
    const fields = [];
    const seen = new Set();
    while (!isOp('}')) {
      const nameTok = expectId('a field name in the record');
      if (seen.has(nameTok.value)) fail(`The field "${nameTok.value}" is written twice in this record`, nameTok);
      seen.add(nameTok.value);
      expectOp(':');
      fields.push({ name: nameTok.value, value: parseExpr(0), line: nameTok.line, col: nameTok.col });
      if (!isOp(',')) break;
      next();
    }
    expectOp('}');
    return node(open, { t: 'Record', fields });
  }

  // scene naam { enter { ... } every frame { ... } when key "X" { ... } }
  // A scene's blocks run only while that scene is on screen. "switch naam" moves to another scene.
  function parseScene() {
    const t = next();
    const nameTok = expectId('a name for the scene after "scene"');
    const index = scenes.length;
    scenes.push({ name: nameTok.value, line: nameTok.line, col: nameTok.col, index });
    expectOp('{');
    let enters = 0;
    while (!isOp('}')) {
      if (cur().type === 'eof') fail('This scene is not closed. Add a "}" after its last block', t);
      if (isKw('enter')) {
        const et = next();
        enters++;
        if (enters > 1) fail('A scene can have only one enter block', et);
        handlers.push(node(et, { t: 'Handler', kind: 'enter', key: null, scene: index, body: parseBlock() }));
      } else if (isKw('every') || isKw('when')) {
        const h = parseHandler();
        if (h.kind === 'start') fail('"when start" is written at the top of the file, not inside a scene', h);
        handlers.push({ ...h, scene: index });
      } else {
        fail('Inside a scene I expected "enter", "every frame", "when key" or "when touch"');
      }
    }
    next();
  }

  function parseStmt() {
    const t = cur();
    if (t.type === 'kw') {
      switch (t.value) {
        case 'for':
          return parseFor();
        case 'let': {
          next();
          const nameTok = expectId('a name after "let"');
          expectOp('=');
          return node(t, { t: 'Let', name: nameTok.value, init: parseExpr(0) });
        }
        case 'fn':
          return parseFn();
        case 'if':
          return parseIf();
        case 'while': {
          next();
          const cond = parseExpr(0);
          return node(t, { t: 'While', cond, body: parseBlock() });
        }
        case 'return': {
          next();
          const sameLine = cur().line === t.line;
          const value = sameLine && !isOp('}') && cur().type !== 'eof' ? parseExpr(0) : null;
          return node(t, { t: 'Return', value });
        }
        case 'switch': {
          next();
          if (cur().type !== 'id') fail(`After "${t.text}" I expected a scene name. Example: ${t.text} play`);
          const nameTok = next();
          return node(t, { t: 'Switch', name: nameTok.value });
        }
        default:
          fail(`The word "${t.text}" cannot start a line here`, t);
      }
    }
    if (t.type === 'id' && isOp('=', peekAt(1))) {
      next();
      next();
      return node(t, { t: 'Assign', name: t.value, value: parseExpr(0) });
    }
    const expr = parseExpr(0);
    if (isOp('=') && expr.t === 'Field') {
      next();
      return node(expr, { t: 'SetField', obj: expr.obj, name: expr.name, value: parseExpr(0) });
    }
    if (expr.t !== 'Call') {
      fail('Only a function call can stand alone on a line. To keep a value, use "let" or "name = value"', t);
    }
    return node(t, { t: 'ExprStmt', expr });
  }

  function parseHandler() {
    const t = next();
    if (t.value === 'every') {
      if (!isKw('frame')) fail('After "every" I expected "frame". Example: every frame { ... }');
      next();
      return node(t, { t: 'Handler', kind: 'frame', key: null, body: parseBlock() });
    }
    if (isKw('start')) {
      next();
      return node(t, { t: 'Handler', kind: 'start', key: null, body: parseBlock() });
    }
    if (isKw('touch')) {
      next();
      return node(t, { t: 'Handler', kind: 'touch', key: null, body: parseBlock() });
    }
    if (isKw('key')) {
      next();
      if (cur().type !== 'str') fail('Write the key name in quotes. Example: when key "ArrowLeft" { ... }');
      const key = next().value;
      return node(t, { t: 'Handler', kind: 'key', key, body: parseBlock() });
    }
    return fail('After "when" I expected start, key or touch. Example: when start { ... }', t);
  }

  function parseExpr(minPrec) {
    let left = parsePrefix();
    for (;;) {
      const t = cur();
      const isLogic = t.type === 'kw' && (t.value === 'and' || t.value === 'or');
      const isBin = t.type === 'op' && PREC[t.value] !== undefined;
      if (!isLogic && !isBin) break;
      const prec = PREC[t.value];
      if (prec <= minPrec) break;
      next();
      const right = parseExpr(prec);
      left = isLogic
        ? node(t, { t: 'Logic', op: t.value, left, right })
        : node(t, { t: 'Bin', op: t.value, left, right });
    }
    return left;
  }

  // After a value, ".name" reads a record field. Chains like player.pos.x work too.
  function parsePostfix(expr) {
    let e = expr;
    while (isOp('.')) {
      next();
      const nameTok = expectId('a field name after "."');
      e = node(nameTok, { t: 'Field', obj: e, name: nameTok.value });
    }
    return e;
  }

  function parsePrefix() {
    return parsePostfix(parsePrimary());
  }

  function parsePrimary() {
    const t = next();
    switch (t.type) {
      case 'num':
        return node(t, { t: 'Num', value: t.value });
      case 'str':
        return node(t, { t: 'Str', value: t.value });
      case 'id': {
        if (isOp('(')) {
          next();
          const args = [];
          if (!isOp(')')) {
            for (;;) {
              args.push(parseExpr(0));
              if (!isOp(',')) break;
              next();
            }
          }
          expectOp(')');
          return node(t, { t: 'Call', name: t.value, args });
        }
        return node(t, { t: 'Var', name: t.value });
      }
      case 'kw':
        if (t.value === 'true' || t.value === 'false') return node(t, { t: 'Bool', value: t.value === 'true' });
        if (t.value === 'not') return node(t, { t: 'Unary', op: 'not', expr: parseExpr(2) });
        break;
      case 'op':
        if (t.value === '(') {
          const inner = parseExpr(0);
          expectOp(')');
          return inner;
        }
        if (t.value === '{') return parseRecord(t);
        if (t.value === '-') return node(t, { t: 'Unary', op: '-', expr: parseExpr(UNARY_PREC) });
        break;
      default:
        break;
    }
    return fail(`I did not expect ${describe(t)} here`, t);
  }

  function parseProgram() {
    const body = [];
    while (cur().type !== 'eof') {
      if (isKw('scene')) parseScene();
      else if (isKw('when') || isKw('every')) handlers.push(parseHandler());
      else body.push(parseStmt());
    }
    return { body, handlers, scenes };
  }

  return parseProgram();
}
