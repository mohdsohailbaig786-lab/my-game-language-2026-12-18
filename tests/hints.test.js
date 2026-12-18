// Friendly hints for symbols that other languages use but Mirza does not.
// Each hint says the Mirza word to use, in English (.mg) and Roman Urdu (.mgur), with the line and column.
import { test, assert } from './harness.js';
import { check } from '../src/mirza.js';
import { lex } from '../src/lexer.js';

function errorFor(src, dialect = 'en') {
  const res = check(src, { dialect });
  assert.equal(res.ok, false, 'the program must be refused');
  return res.errors[0];
}

test('hint: "&&" tells the reader to write "and" (English and Roman Urdu), with the line and column', () => {
  const src = 'let a = 1\nif a > 0 && a < 3 { print(a) }\n';
  assert.match(errorFor(src, 'en'), /Use the word "and" instead of "&" or "&&" \(line 2, column 10\)/);
  assert.match(errorFor(src.replace(/if/, 'agar').replace(/let/, 'rakho').replace('print', 'likho'), 'ur'), /"aur" likhein \(line 2, column 12\)/);
});

test('hint: a single "&" gets the same hint', () => {
  assert.match(errorFor('let a = 1\nlet b = a & 1\n'), /Use the word "and"/);
});

test('hint: "||" and "|" tell the reader to write "or"', () => {
  assert.match(errorFor('let a = 1\nif a > 0 || a < 3 { print(a) }\n'), /Use the word "or" instead of "\|" or "\|\|" \(line 2, column 10\)/);
  assert.match(errorFor('let a = 1 | 2\n', 'ur'), /"ya" likhein \(line 1, column 11\)/);
});

test('hint: "===" is explained as "==", in both languages', () => {
  assert.match(errorFor('let a = 1\nif a === 1 { print(a) }\n'), /Mirza has no "===". Use "==" \(two equal signs\) to compare two values \(line 2, column 6\)/);
  assert.match(errorFor('rakho a = 1\nagar a === 1 { likho(a) }\n', 'ur'), /"==" \(do barabar ke nishan\) likhein \(line 2, column 8\)/);
});

test('hint: "if a = 1" and "while a = 1" say to use "==", in both languages', () => {
  assert.match(errorFor('let a = 1\nif a = 1 { print(a) }\n'), /To compare two values use "==". A single "=" only sets a value \(line 2, column 6\)/);
  assert.match(errorFor('rakho a = 1\njabtak a = 1 { likho(a) }\n', 'ur'), /"==" likhein\. Akela "=" sirf value rakhta hai \(line 2, column 10\)/);
});

test('hint: "+=" and the other "op=" forms are written out in full', () => {
  assert.match(errorFor('let a = 1\na += 2\n'), /"\+=" is not in Mirza\. To change a value, write it out: name = name \+ value \(line 2, column 3\)/);
  assert.match(errorFor('rakho a = 1\na -= 2\n', 'ur'), /"-=" Mirza mein nahi hota\. Value badalne ke liye likhein: naam = naam - value \(line 2, column 3\)/);
});

test('hint: ";" is not needed, the next step goes on a new line', () => {
  assert.match(errorFor('let a = 1;\nprint(a)\n'), /does not need ";" at the end of a line\. Start the next step on a new line \(line 1, column 10\)/);
  assert.match(errorFor('rakho a = 1;\n', 'ur'), /";" ki zaroorat nahi\. Agla kaam nayi line par likhein \(line 1, column 12\)/);
});

test('hint: square brackets are explained as newList() and push()', () => {
  assert.match(errorFor('let xs = [1, 2]\n'), /Mirza has no \[ \] lists\. Make a list with newList\(\) and add values with push\(list, value\) \(line 1, column 10\)/);
  assert.match(errorFor('rakho xs = [1]\n', 'ur'), /push\(list, value\) se dalein \(line 1, column 12\)/);
});

test('hint: single quotes are explained as double quotes for text', () => {
  const en = errorFor("print('hi')\n");
  assert.ok(en.includes('Text goes in double quotes (") here, not single quotes (\')'), en);
  assert.ok(en.includes('(line 1, column 7)'), en);
  const ur = errorFor("likho('hi')\n", 'ur');
  assert.ok(ur.includes("Text ke liye double quote (\") lagayein, single quote (') nahi"), ur);
  assert.ok(ur.includes('(line 1, column 7)'), ur);
});

test('hint: slash-star comments are explained as // lines', () => {
  const en = errorFor('x = 1 /* note */\n');
  assert.ok(en.includes('Mirza has no /* */ comments. Start each comment line with //'), en);
  assert.ok(en.includes('(line 1, column 7)'), en);
  const ur = errorFor('rakho x = 1 /* note */\n', 'ur');
  assert.ok(ur.includes('Mirza mein /* */ comment nahi hote. Har comment line ke shuru mein // lagayein'), ur);
  assert.ok(ur.includes('(line 1, column 13)'), ur);
});

test('hint: unknown text escapes such as \q are refused, and the allowed ones are listed', () => {
  const en = errorFor('print("a\\q")\n');
  assert.ok(en.includes('"\\q" is not a text escape. Use \\n (new line), \\t (tab), \\" (quote) or \\\\ (backslash)'), en);
  assert.ok(en.includes('(line 1, column 9)'), en);
  const ur = errorFor('likho("a\\q")\n', 'ur');
  assert.ok(ur.includes('"\\q" Mirza mein text escape nahi hai.'), ur);
  assert.ok(ur.includes('(line 1, column 9)'), ur);
});

test('text escapes \\n, \\t, \\" and \\\\ still give the right text', () => {
  const [tok] = lex('"a\\"b\\\\c\\n\\t"\n').filter((t) => t.type === 'str');
  assert.equal(tok.value, 'a"b\\c\n\t');
});

test('hint: "#" comments are refused, and the hint says to use //', () => {
  assert.match(errorFor('let a = 1\n# a comment\n'), /Mirza comments start with \/\/ \(two slashes\), not # \(line 2, column 1\)/);
  assert.match(errorFor('rakho a = 1\n# comment\n', 'ur'), /Mirza mein comment \/\/ se shuru hota hai, # se nahi \(line 2, column 1\)/);
});

test('hint: a backtick gets the double-quote hint, in both languages', () => {
  assert.match(errorFor('let a = `x`\n'), /Text goes in double quotes \("\), not in backticks\. Join pieces with \+ \(line 1, column 9\)/);
  assert.match(errorFor('rakho a = `x`\n', 'ur'), /Text ke liye double quote \("\) lagayein, backtick nahi\. Tukde \+ se jorein \(line 1, column 11\)/);
});

test('hint: "++" and "--" at the end of a line say to write the change out', () => {
  assert.match(errorFor('let a = 1\na++\n'), /Mirza has no "\+\+"\. To change a value by one, write it out: name = name \+ 1 \(line 2, column 2\)/);
  assert.match(errorFor('let a = 1\na--\n'), /Mirza has no "--"\. To change a value by one, write it out: name = name - 1 \(line 2, column 2\)/);
  assert.match(errorFor('rakho a = 1\na++\n', 'ur'), /Mirza mein "\+\+" nahi hota\. Value ek se badalne ke liye likhein: naam = naam \+ 1 \(line 2, column 2\)/);
});

test('hint: "<>" says to use "!=" for not equal, in both languages', () => {
  assert.match(errorFor('let a = 1\nif a <> 2 { print(a) }\n'), /Mirza has no "<>"\. To say not equal, use "!=" \(line 2, column 6\)/);
  assert.match(errorFor('rakho a = 1\nagar a <> 2 { likho(a) }\n', 'ur'), /"<>" Mirza mein nahi hota\. Barabar na ho to "!=" likhein \(line 2, column 8\)/);
});

test('hint: "?" says Mirza has no choice operator, and points to if and else', () => {
  assert.match(errorFor('let a = 1\nlet b = a > 0 ? 1 : 2\n'), /Mirza has no "\?" choice\. Use if and else on separate lines \(line 2, column 15\)/);
  assert.match(errorFor('rakho a = 1\nrakho b = a > 0 ? 1 : 2\n', 'ur'), /"\?" wala chunav Mirza mein nahi hota\. Agar aur warna alag lines par likhein \(line 2, column 17\)/);
});

test('hint: triple quotes say to write one line of text, with \\n for a new line', () => {
  assert.match(errorFor('let a = """hi"""\n'), /Mirza has no triple quotes\. Write the text on one line, and use \\n for a new line \(line 1, column 9\)/);
  assert.match(errorFor('rakho a = """hi"""\n', 'ur'), /Mirza mein teen quote nahi hote\. Text ek line mein likhein, nayi line ke liye \\n likhein \(line 1, column 11\)/);
});

test('hint: null, nil, None and undefined are not Mirza words, and the hint says to give a value', () => {
  assert.match(errorFor('let a = null\n'), /"null" is not a Mirza word\. Mirza has no empty value, so give a value like 0 or "" \(line 1, column 9\)/);
  assert.match(errorFor('let a = None\n'), /"None" is not a Mirza word/);
  assert.match(errorFor('rakho a = nil\n', 'ur'), /"nil" Mirza ka lafz nahi hai\. Mirza mein khali value nahi hoti, jaise 0 ya "" likhein \(line 1, column 11\)/);
});

test('hint: "var" is not Mirza, the hint says to use let (English and Roman Urdu)', () => {
  assert.ok(errorFor('var a = 1\n').endsWith('Mirza has no "var". To keep a value, write: let name = value (line 1, column 1)'));
  assert.ok(errorFor('var a = 1\n', 'ur').endsWith('Mirza mein "var" nahi hota. Value rakhne ke liye likhein: rakho naam = value (line 1, column 1)'));
});

test('hint: "function", "def" and "func" are not Mirza, the hint says to use fn (English and Roman Urdu)', () => {
  assert.ok(errorFor('function f() {}\n').includes('Mirza has no "function". To make a function, write: fn name(x) { ... } (line 1, column 1)'));
  assert.ok(errorFor('def f() { }\n').includes('Mirza has no "def". To make a function, write: fn name(x) { ... } (line 1, column 1)'));
  assert.ok(errorFor('func f() { }\n', 'ur').includes('Mirza mein "func" nahi hota. Function banane ke liye likhein: kaam naam(x) { ... } (line 1, column 1)'));
});

test('hint: "elif" is not Mirza, the hint says to use "else if" (line 2, column 1)', () => {
  assert.ok(errorFor('let a = 1\nelif a == 1 { print(a) }\n').endsWith('Mirza has no "elif". Use "else if" instead (line 2, column 1)'));
  assert.ok(errorFor('rakho a = 1\nelif a == 1 { likho(a) }\n', 'ur').endsWith('Mirza mein "elif" nahi hota. Uske bajaye "warna agar" likhein (line 2, column 1)'));
});

test('hint: "console.log" is not Mirza, the hint says to use print (English and Roman Urdu)', () => {
  assert.ok(errorFor('console.log(1)\n').endsWith('Mirza has no "console". To show a value on screen, use print(value) (line 1, column 1)'));
  assert.ok(errorFor('console.log(1)\n', 'ur').endsWith('Mirza mein "console" nahi hota. Value dikhane ke liye likhein: likho(value) (line 1, column 1)'));
});

test('hint: "**" is not Mirza, the hint says to use pow(a, b) (English and Roman Urdu)', () => {
  assert.ok(errorFor('let a = 2 ** 3\n').endsWith('Mirza has no "**" power sign. To raise a number to a power, use pow(a, b) (line 1, column 11)'));
  assert.ok(errorFor('rakho a = 2 ** 3\n', 'ur').endsWith('Mirza mein "**" nahi hota. Power ke liye pow(a, b) likhein (line 1, column 13)'));
});

test('hint: "=>" is not Mirza, the hint says to write a fn (English and Roman Urdu)', () => {
  assert.ok(errorFor('let f = (x) => x\n').endsWith('Mirza has no "=>" arrow. To make a function, write: fn name(x) { ... } (line 1, column 13)'));
  assert.ok(errorFor('rakho f = (x) => x\n', 'ur').endsWith('Mirza mein "=>" nahi hota. Function banane ke liye likhein: kaam naam(x) { ... } (line 1, column 15)'));
});

test('hint: "append" is not Mirza, the hint says to use push (English and Roman Urdu)', () => {
  assert.ok(errorFor('let a = append(1, 2)\n').endsWith('Mirza has no "append". To add a value to a list, use push(list, value) (line 1, column 9)'));
  assert.ok(errorFor('rakho a = append(1, 2)\n', 'ur').endsWith('Mirza mein "append" nahi hota. List mein value dalne ke liye push(list, value) likhein (line 1, column 11)'));
});

test('hint: "length" is not Mirza, the hint says to use size (English and Roman Urdu)', () => {
  assert.ok(errorFor('let a = length(1)\n').endsWith('Mirza has no "length". To count the items in a list, use size(list) (line 1, column 9)'));
  assert.ok(errorFor('rakho a = length(1)\n', 'ur').endsWith('Mirza mein "length" nahi hota. List ke items ginne ke liye size(list) likhein (line 1, column 11)'));
});

test('hint: "forEach" is not Mirza, the hint shows the for loop (English and Roman Urdu)', () => {
  assert.ok(errorFor('let a = forEach(3)\n').endsWith('Mirza has no "forEach". To go through each item in a list, use: for x in list { ... } (line 1, column 9)'));
  assert.ok(errorFor('rakho a = forEach(3)\n', 'ur').endsWith('Mirza mein "forEach" nahi hota. List ke har item ke liye likhein: dohrao x mein list { ... } (line 1, column 11)'));
  // The loop the hint shows is a real Mirza loop in both dialects.
  assert.equal(check('let xs = newList()\npush(xs, 1)\nlet t = 0\nfor x in xs {\n  t = t + x\n}\n', { dialect: 'en' }).ok, true);
  assert.equal(check('rakho xs = newList()\npush(xs, 1)\nrakho t = 0\ndohrao x mein xs {\n  t = t + x\n}\n', { dialect: 'ur' }).ok, true);
});

test('hint: "map" is not Mirza, the hint says to use a for loop and push (English and Roman Urdu)', () => {
  assert.ok(errorFor('let a = map(1, 2)\n').endsWith('Mirza has no "map". To make a new list from another list, use a for loop and push (line 1, column 9)'));
  assert.ok(errorFor('rakho a = map(1, 2)\n', 'ur').endsWith('Mirza mein "map" nahi hota. Nayi list banane ke liye dohrao aur push use karein (line 1, column 11)'));
});

test('hint: "filter" is not Mirza, the hint says to use a for loop with if and push (English and Roman Urdu)', () => {
  assert.ok(errorFor('let a = filter(1, 2)\n').endsWith('Mirza has no "filter". To keep only some items, use a for loop with if and push (line 1, column 9)'));
  assert.ok(errorFor('rakho a = filter(1, 2)\n', 'ur').endsWith('Mirza mein "filter" nahi hota. Kuch items chunne ke liye dohrao aur agar ke saath push use karein (line 1, column 11)'));
});

test('hint: "Math.floor" is not Mirza, the hint names the plain math words (English and Roman Urdu)', () => {
  assert.ok(errorFor('let a = Math.floor(2.5)\n').endsWith('Mirza has no "Math". For rounding down use floor(x), for the square root use sqrt(x), for the absolute value use abs(x) (line 1, column 9)'));
  assert.ok(errorFor('rakho a = Math.floor(2.5)\n', 'ur').endsWith('Mirza mein "Math" nahi hota. Neeche round karne ke liye floor(x), square root ke liye sqrt(x), absolute value ke liye abs(x) likhein (line 1, column 11)'));
  // The plain word the hint names is a real Mirza built-in.
  assert.equal(check('let a = floor(2.5)\nprint(a)\n', { dialect: 'en' }).ok, true);
});
