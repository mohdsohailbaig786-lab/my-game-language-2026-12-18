// Step 1: text -> tokens. Each token knows its line and column for friendly errors.

import { DIALECTS, BUILTIN_ALIASES } from './keywords.js';
import { MgError } from './errors.js';

const TWO_CHAR = ['==', '!=', '<=', '>='];
const ONE_CHAR = '(){},=<>+-*/%.:';
const ESCAPES = { n: '\n', t: '\t', '"': '"', '\\': '\\' };

const isDigit = (c) => c !== undefined && c >= '0' && c <= '9';
const isAlpha = (c) => c !== undefined && ((c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || c === '_');
const isWord = (c) => isAlpha(c) || isDigit(c);
const has = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);

export function lex(src, dialect = 'en') {
  const words = DIALECTS[dialect];
  if (!words) throw new MgError(`Unknown dialect "${dialect}"`);
  const aliases = BUILTIN_ALIASES[dialect] || {};
  const tokens = [];
  const n = src.length;
  let i = 0;
  let line = 1;
  let lineStart = 0;

  while (i < n) {
    const ch = src[i];
    const col = i - lineStart + 1;

    if (ch === '\n') {
      line++;
      i++;
      lineStart = i;
      continue;
    }
    if (ch === ' ' || ch === '\t' || ch === '\r') {
      i++;
      continue;
    }
    if (ch === '/' && src[i + 1] === '/') {
      while (i < n && src[i] !== '\n') i++;
      continue;
    }
    if (ch === '/' && src[i + 1] === '*') {
      throw new MgError({ en: 'Mirza has no /* */ comments. Start each comment line with //', ur: 'Mirza mein /* */ comment nahi hote. Har comment line ke shuru mein // lagayein' }, { line, col });
    }
    if (isDigit(ch)) {
      let j = i;
      let dot = false;
      while (j < n && (isDigit(src[j]) || (src[j] === '.' && !dot && isDigit(src[j + 1])))) {
        if (src[j] === '.') dot = true;
        j++;
      }
      tokens.push({ type: 'num', value: Number(src.slice(i, j)), text: src.slice(i, j), line, col });
      i = j;
      continue;
    }
    if (isAlpha(ch)) {
      let j = i;
      while (j < n && isWord(src[j])) j++;
      const word = src.slice(i, j);
      let tok;
      if (has(words, word)) tok = { type: 'kw', value: words[word] };
      else if (has(aliases, word)) tok = { type: 'id', value: aliases[word] };
      else tok = { type: 'id', value: word };
      tokens.push({ ...tok, text: word, line, col });
      i = j;
      continue;
    }
    if (src.startsWith('"""', i)) {
      throw new MgError({ en: 'Mirza has no triple quotes. Write the text on one line, and use \\n for a new line', ur: 'Mirza mein teen quote nahi hote. Text ek line mein likhein, nayi line ke liye \\n likhein' }, { line, col });
    }
    if (ch === '"') {
      let j = i + 1;
      let out = '';
      for (;;) {
        if (j >= n || src[j] === '\n') {
          throw new MgError({ en: 'This text is not closed. Add a " at its end', ur: 'Ye text band nahi hua. Iske aakhir mein " lagayein' }, { line, col });
        }
        const c = src[j];
        if (c === '"') break;
        if (c === '\\') {
          const e = src[j + 1];
          if (e === undefined || e === '\n') {
            throw new MgError({ en: 'This text is not closed. Add a " at its end', ur: 'Ye text band nahi hua. Iske aakhir mein " lagayein' }, { line, col });
          }
          if (!has(ESCAPES, e)) {
            throw new MgError({ en: `"\\${e}" is not a text escape. Use \\n (new line), \\t (tab), \\" (quote) or \\\\ (backslash)`, ur: `"\\${e}" Mirza mein text escape nahi hai. \\n (nayi line), \\t (tab), \\" (quote) ya \\\\ (backslash) likhein` }, { line, col: j - lineStart + 1 });
          }
          out += ESCAPES[e];
          j += 2;
          continue;
        }
        out += c;
        j++;
      }
      tokens.push({ type: 'str', value: out, text: src.slice(i, j + 1), line, col });
      i = j + 1;
      continue;
    }
    if (src.startsWith('===', i)) {
      throw new MgError({ en: 'Mirza has no "===". Use "==" (two equal signs) to compare two values', ur: 'Mirza mein "===" nahi hota. Barabar dekhne ke liye "==" (do barabar ke nishan) likhein' }, { line, col });
    }
    if ('+-*/'.includes(ch) && src[i + 1] === '=') {
      throw new MgError({ en: `"${ch}=" is not in Mirza. To change a value, write it out: name = name ${ch} value`, ur: `"${ch}=" Mirza mein nahi hota. Value badalne ke liye likhein: naam = naam ${ch} value` }, { line, col });
    }
    if (src.startsWith('**', i)) {
      throw new MgError({ en: 'Mirza has no "**" power sign. To raise a number to a power, use pow(a, b)', ur: 'Mirza mein "**" nahi hota. Power ke liye pow(a, b) likhein' }, { line, col });
    }
    if (src.startsWith('++', i) || (src.startsWith('--', i) && (src[i + 2] === undefined || /\s/.test(src[i + 2])))) {
      const op = src[i];
      throw new MgError({ en: `Mirza has no "${op}${op}". To change a value by one, write it out: name = name ${op} 1`, ur: `Mirza mein "${op}${op}" nahi hota. Value ek se badalne ke liye likhein: naam = naam ${op} 1` }, { line, col });
    }
    if (src.startsWith('=>', i)) {
      throw new MgError({ en: 'Mirza has no "=>" arrow. To make a function, write: fn name(x) { ... }', ur: 'Mirza mein "=>" nahi hota. Function banane ke liye likhein: kaam naam(x) { ... }' }, { line, col });
    }
    if (src.startsWith('<>', i)) {
      throw new MgError({ en: 'Mirza has no "<>". To say not equal, use "!="', ur: '"<>" Mirza mein nahi hota. Barabar na ho to "!=" likhein' }, { line, col });
    }
    if (src.startsWith('!==', i)) {
      throw new MgError({ en: 'Mirza has no "!==". To say not equal, use "!="', ur: 'Mirza mein "!==" nahi hota. Barabar na ho to "!=" likhein' }, { line, col });
    }
    const two = src.substr(i, 2);
    if (TWO_CHAR.includes(two)) {
      tokens.push({ type: 'op', value: two, text: two, line, col });
      i += 2;
      continue;
    }
    if (ch === '!') {
      throw new MgError({ en: 'Use the word "not" instead of "!"', ur: 'Ye "!" ki jagah "nahi" likhein' }, { line, col });
    }
    if (ch === '&') {
      throw new MgError({ en: 'Use the word "and" instead of "&" or "&&"', ur: 'Ye "&" ya "&&" ki jagah "aur" likhein' }, { line, col });
    }
    if (ch === '[' || ch === ']') {
      throw new MgError({ en: 'Mirza has no [ ] lists. Make a list with newList() and add values with push(list, value)', ur: 'Mirza mein [ ] nahi hote. List newList() se banayein, aur value push(list, value) se dalein' }, { line, col });
    }
    if (ch === '`') {
      throw new MgError({ en: 'Text goes in double quotes ("), not in backticks. Join pieces with +', ur: 'Text ke liye double quote (") lagayein, backtick nahi. Tukde + se jorein' }, { line, col });
    }
    if (ch === "'") {
      throw new MgError({ en: 'Text goes in double quotes (") here, not single quotes (\')', ur: "Text ke liye double quote (\") lagayein, single quote (') nahi" }, { line, col });
    }
    if (ch === '#') {
      throw new MgError({ en: 'Mirza comments start with // (two slashes), not #', ur: 'Mirza mein comment // se shuru hota hai, # se nahi' }, { line, col });
    }
    if (ch === ';') {
      const onLine = tokens.filter((tk) => tk.line === line);
      const forAt = onLine.findIndex((tk) => tk.type === 'kw' && tk.value === 'for');
      if (forAt >= 0 && onLine.slice(forAt + 1).some((tk) => tk.type === 'op' && tk.value === '(')) {
        throw new MgError({ en: 'Mirza has no "( ; ; )" loop. Use: for item in list { ... }, for example for coin in coins { ... }', ur: 'Mirza mein "( ; ; )" wala loop nahi hota. Likhein: dohrao item mein list { ... }, jaise dohrao coin mein coins { ... }' }, { line, col });
      }
      throw new MgError({ en: 'Mirza does not need ";" at the end of a line. Start the next step on a new line', ur: '";" ki zaroorat nahi. Agla kaam nayi line par likhein' }, { line, col });
    }
    if (ch === '?') {
      throw new MgError({ en: 'Mirza has no "?" choice. Use if and else on separate lines', ur: '"?" wala chunav Mirza mein nahi hota. Agar aur warna alag lines par likhein' }, { line, col });
    }
    if (ch === '|') {
      throw new MgError({ en: 'Use the word "or" instead of "|" or "||"', ur: 'Ye "|" ya "||" ki jagah "ya" likhein' }, { line, col });
    }
    if (ONE_CHAR.includes(ch)) {
      tokens.push({ type: 'op', value: ch, text: ch, line, col });
      i++;
      continue;
    }
    throw new MgError({ en: `I do not know the character "${ch}"`, ur: `Mujhe akshar "${ch}" samajh nahi aata` }, { line, col });
  }

  tokens.push({ type: 'eof', value: '', text: '', line, col: i - lineStart + 1 });
  return tokens;
}
