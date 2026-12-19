// Step 2: tokens -> syntax tree. Expressions use a Pratt (precedence climbing) parser.
// Statements do not need semicolons: a new line or a new keyword starts the next one.

import { MgError } from './errors.js';

const PREC = { or: 1, and: 2, '==': 3, '!=': 3, '<': 4, '<=': 4, '>': 4, '>=': 4, '+': 5, '-': 5, '*': 6, '/': 6, '%': 6 };
const UNARY_PREC = 7;

// Words a line may start with in other languages. Each one gives the Mirza way instead.
const OTHER_LANGUAGE_WORDS = new Map([
  ['var', { en: 'Mirza has no "var". To keep a value, write: let name = value', ur: 'Mirza mein "var" nahi hota. Value rakhne ke liye likhein: rakho naam = value' }],
  ['function', { en: 'Mirza has no "function". To make a function, write: fn name(x) { ... }', ur: 'Mirza mein "function" nahi hota. Function banane ke liye likhein: kaam naam(x) { ... }' }],
  ['def', { en: 'Mirza has no "def". To make a function, write: fn name(x) { ... }', ur: 'Mirza mein "def" nahi hota. Function banane ke liye likhein: kaam naam(x) { ... }' }],
  ['func', { en: 'Mirza has no "func". To make a function, write: fn name(x) { ... }', ur: 'Mirza mein "func" nahi hota. Function banane ke liye likhein: kaam naam(x) { ... }' }],
  ['elif', { en: 'Mirza has no "elif". Use "else if" instead', ur: 'Mirza mein "elif" nahi hota. Uske bajaye "warna agar" likhein' }],
  ['console', { en: 'Mirza has no "console". To show a value on screen, use print(value)', ur: 'Mirza mein "console" nahi hota. Value dikhane ke liye likhein: likho(value)' }],
  ['class', { en: 'Mirza has no "class". To group values, use a record like { x: 0, y: 0 }. For actions, use fn', ur: 'Mirza mein "class" nahi hota. Values ek saath rakhne ke liye record likhein, jaise { x: 0, y: 0 }. Kaam ke liye fn use karein' }],
  ['do', { en: 'Mirza has no "do". Use "for item in list { ... }" to repeat, or "while" to repeat while something is true', ur: 'Mirza mein "do" nahi hota. Dohrane ke liye "dohrao item mein list { ... }" ya "jabtak" likhein' }],
  ['async', { en: 'Mirza has no "async". Every step runs in order, so write the steps one after another', ur: 'Mirza mein "async" nahi hota. Har step tarteeb se chalta hai, isliye steps ek ke baad ek likhein' }],
  ['typeof', { en: 'Mirza has no "typeof". Values are numbers, texts, yes or no, lists or records, so check the value you need with if, like if x == 3 { ... }', ur: 'Mirza mein "typeof" nahi hota. Value ki kism ke liye if se check karein, jaise agar x == 3 { ... }' }],
  ['new', { en: 'Mirza has no "new". To make an empty list use newList(). A record looks like { x: 1, y: 2 }', ur: 'Mirza mein "new" nahi hota. Khali list ke liye newList() likhein. Record aisa dikhta hai: { x: 1, y: 2 }' }],
  ['Object', { en: 'Mirza has no "Object". Keep values in a record like { x: 1, y: 2 } and read them with a dot, like rec.x', ur: 'Mirza mein "Object" nahi hota. Values record mein rakhein, jaise { x: 1, y: 2 }, aur dot se padhein, jaise rec.x' }],
  ['JSON', { en: 'Mirza has no "JSON". To make text from a value, use toText(value)', ur: 'Mirza mein "JSON" nahi hota. Value se text banane ke liye toText(value) likhein' }],
  ['Array', { en: 'Mirza has no "Array". Make a list with newList(), and check its size with size(list)', ur: 'Mirza mein "Array" nahi hota. List newList() se banayein, aur uska size size(list) se dekhein' }],
  ['import', { en: 'Mirza has no "import". A game is one file, so put all the code in that same file', ur: 'Mirza mein "import" nahi hota. Game ek hi file mein likhi jaati hai, sara code usi mein rakhein' }],
  ['export', { en: 'Mirza has no "export". A game is one file, so there is nothing to export', ur: 'Mirza mein "export" nahi hota. Game ek hi file hai, isliye kuch export karne ki zaroorat nahi' }],
  ['try', { en: 'Mirza has no "try". Check the value with if first, so no error needs catching', ur: 'Mirza mein "try" nahi hota. Pehle if se value check karein, to error pakadne ki zaroorat nahi padti' }],
  ['catch', { en: 'Mirza has no "catch". Check the value with if first, so no error needs catching', ur: 'Mirza mein "catch" nahi hota. Pehle if se value check karein, to error pakadne ki zaroorat nahi padti' }],
  ['throw', { en: 'Mirza has no "throw". To stop with a message, check the value with if and print it', ur: 'Mirza mein "throw" nahi hota. Message ke saath rokne ke liye if se value check karke print karein' }],
]);
// Words that are never valid inside an expression, even as a call.
const NOT_IN_EXPRESSIONS = new Set(['typeof', 'new', 'Object', 'JSON', 'Array']);

// "Math" is a JavaScript habit. Mirza has the same math as plain words.
const MATH_WORD = {
  en: 'Mirza has no "Math". For rounding down use floor(x), for the square root use sqrt(x), for the absolute value use abs(x)',
  ur: 'Mirza mein "Math" nahi hota. Neeche round karne ke liye floor(x), square root ke liye sqrt(x), absolute value ke liye abs(x) likhein',
};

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
  const describeUr = (t) => {
    if (t.type === 'eof') return 'file ka aakhri hissa';
    if (t.type === 'str') return `text ${t.text}`;
    if (t.type === 'num') return `number ${t.value}`;
    return `"${t.text}"`;
  };
  const fail = (message, t = cur(), hint = null) => {
    throw new MgError(message, { line: t.line, col: t.col, hint });
  };
  const expectOp = (v) => {
    if (!isOp(v)) fail({ en: `I expected "${v}" here but found ${describe(cur())}`, ur: `Yahan "${v}" chahiye tha, lekin ${describeUr(cur())} mila` });
    return next();
  };
  const expectId = (what) => {
    if (cur().type !== 'id') fail({ en: `I expected ${what.en} here but found ${describe(cur())}`, ur: `Yahan ${what.ur} chahiye tha, lekin ${describeUr(cur())} mila` });
    return next();
  };
  const node = (t, props) => ({ ...props, line: t.line, col: t.col });

  function parseBlock() {
    const open = expectOp('{');
    const body = [];
    while (!isOp('}')) {
      if (cur().type === 'eof') fail({ en: 'This block is not closed. Add a "}" after its last line', ur: 'Ye block band nahi hua. Aakhri line ke baad "}" likhein' }, open);
      body.push(parseStmt());
    }
    next();
    return body;
  }

  // A single "=" after a condition is almost always a typo for "==".
  function checkNotAssign() {
    if (isOp('=')) fail({ en: 'To compare two values use "==". A single "=" only sets a value', ur: 'Do values barabar dekhne ke liye "==" likhein. Akela "=" sirf value rakhta hai' });
  }

  function parseIf() {
    const t = next();
    const cond = parseExpr(0);
    checkNotAssign();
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
    const nameTok = expectId({ en: 'a name for the fn after "fn"', ur: 'kaam (fn) ke baad ek naam' });
    expectOp('(');
    const params = [];
    if (!isOp(')')) {
      for (;;) {
        const pt = expectId({ en: 'a parameter name', ur: 'ek parameter ka naam' });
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
    if (isOp('(')) fail({ en: 'Mirza has no "( ; ; )" loop. Use: for item in list { ... }, for example for coin in coins { ... }', ur: 'Mirza mein "( ; ; )" wala loop nahi hota. Likhein: dohrao item mein list { ... }, jaise dohrao coin mein coins { ... }' }, cur());
    const item = expectId({ en: 'a name for each item after "for"', ur: 'dohrao ke baad har item ka ek naam' });
    if (!isKw('in')) fail({ en: `After "${item.text}" I expected "in". Example: for ${item.text} in list { ... }`, ur: `"${item.text}" ke baad "mein" chahiye tha. Misaal: dohrao ${item.text} mein list { ... }` });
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
      body: [pick, ...body],
      step: [bump],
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
      const nameTok = expectId({ en: 'a field name in the record', ur: 'record mein ek field ka naam' });
      if (seen.has(nameTok.value)) fail({ en: `The field "${nameTok.value}" is written twice in this record`, ur: `Field "${nameTok.value}" is record mein do baar likha gaya hai` }, nameTok);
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
    const nameTok = expectId({ en: 'a name for the scene after "scene"', ur: 'manzar ke baad ek naam' });
    const index = scenes.length;
    scenes.push({ name: nameTok.value, line: nameTok.line, col: nameTok.col, index });
    expectOp('{');
    let enters = 0;
    while (!isOp('}')) {
      if (cur().type === 'eof') fail({ en: 'This scene is not closed. Add a "}" after its last block', ur: 'Ye manzar band nahi hua. Aakhri block ke baad "}" likhein' }, t);
      if (isKw('enter')) {
        const et = next();
        enters++;
        if (enters > 1) fail({ en: 'A scene can have only one enter block', ur: 'Ek manzar mein sirf ek dakhil block ho sakta hai' }, et);
        handlers.push(node(et, { t: 'Handler', kind: 'enter', key: null, scene: index, body: parseBlock() }));
      } else if (isKw('every') || isKw('when')) {
        const h = parseHandler();
        if (h.kind === 'start') fail({ en: '"when start" is written at the top of the file, not inside a scene', ur: '"jab shuru" file ke top par likha jata hai, manzar ke andar nahi' }, h);
        handlers.push({ ...h, scene: index });
      } else {
        fail({ en: 'Inside a scene I expected "enter", "every frame", "when key" or "when touch"', ur: 'Manzar ke andar "dakhil", "har frame", "jab key" ya "jab touch" chahiye tha' });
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
          const nameTok = expectId({ en: 'a name after "let"', ur: 'rakho ke baad ek naam' });
          expectOp('=');
          return node(t, { t: 'Let', name: nameTok.value, init: parseExpr(0) });
        }
        // const is a let whose name can never get a new value with "=" (the resolver checks that).
        case 'const': {
          next();
          const nameTok = expectId({ en: 'a name after "const"', ur: 'pakka ke baad ek naam' });
          expectOp('=');
          return node(t, { t: 'Let', name: nameTok.value, init: parseExpr(0), constant: true });
        }
        case 'fn':
          return parseFn();
        case 'if':
          return parseIf();
        case 'while': {
          next();
          const cond = parseExpr(0);
          checkNotAssign();
          return node(t, { t: 'While', cond, body: parseBlock(), step: [] });
        }
        // break leaves the nearest loop. continue skips the rest of the loop body and goes on to the next round.
        case 'break':
          next();
          return node(t, { t: 'Break' });
        case 'continue':
          next();
          return node(t, { t: 'Continue' });
        case 'return': {
          next();
          const sameLine = cur().line === t.line;
          const value = sameLine && !isOp('}') && cur().type !== 'eof' ? parseExpr(0) : null;
          return node(t, { t: 'Return', value });
        }
        case 'switch': {
          next();
          if (cur().type !== 'id') fail({ en: `After "${t.text}" I expected a scene name. Example: ${t.text} play`, ur: `"${t.text}" ke baad manzar ka naam chahiye tha. Misaal: ${t.text} khel` });
          const nameTok = next();
          return node(t, { t: 'Switch', name: nameTok.value });
        }
        default:
          fail({ en: `The word "${t.text}" cannot start a line here`, ur: `Lafz "${t.text}" yahan se line shuru nahi kar sakta` }, t);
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
    const otherWord = expr.t === 'Var' ? OTHER_LANGUAGE_WORDS.get(expr.name) : (expr.t === 'Field' && expr.obj.t === 'Var' ? OTHER_LANGUAGE_WORDS.get(expr.obj.name) : null);
    if (otherWord) fail(otherWord, expr.t === 'Var' ? expr : expr.obj);
    if (expr.t !== 'Call') {
      fail({ en: 'Only a function call can stand alone on a line. To keep a value, use "let" or "name = value"', ur: 'Line par sirf function ka call akela ho sakta hai. Value rakhne ke liye "rakho" ya "naam = value" likhein' }, t);
    }
    return node(t, { t: 'ExprStmt', expr });
  }

  function parseHandler() {
    const t = next();
    if (t.value === 'every') {
      if (!isKw('frame')) fail({ en: 'After "every" I expected "frame". Example: every frame { ... }', ur: '"har" ke baad "frame" chahiye tha. Misaal: har frame { ... }' });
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
      if (cur().type !== 'str') fail({ en: 'Write the key name in quotes. Example: when key "ArrowLeft" { ... }', ur: 'Key ka naam quotes mein likhein. Misaal: jab key "ArrowLeft" { ... }' });
      const key = next().value;
      return node(t, { t: 'Handler', kind: 'key', key, body: parseBlock() });
    }
    return fail({ en: 'After "when" I expected start, key or touch. Example: when start { ... }', ur: '"jab" ke baad shuru, key ya touch chahiye tha. Misaal: jab shuru { ... }' }, t);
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
    if (e.t === 'Var' && e.name === 'Math' && isOp('.')) fail(MATH_WORD, e);
    while (isOp('.')) {
      next();
      const nameTok = expectId({ en: 'a field name after "."', ur: 'nuqte (.) ke baad field ka naam' });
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
        if (NOT_IN_EXPRESSIONS.has(t.value)) fail(OTHER_LANGUAGE_WORDS.get(t.value), t);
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
        if (t.value === 'fn') fail({ en: 'A fn needs a name here. Write it on its own line, like fn name(x) { ... }, then call it as name(x)', ur: 'Yahan fn ka naam zaroori hai. Alag line par likhein, jaise kaam naam(x) { ... }, phir naam(x) se call karein' }, t);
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
    return fail({ en: `I did not expect ${describe(t)} here`, ur: `Yahan ${describeUr(t)} ki umeed nahi thi` }, t);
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
