// The meaning of every operator. The VM and the JavaScript backend both call these,
// so the two targets cannot drift apart on arithmetic, comparisons or type checks.

import { MgError, suggest } from './errors.js';

const fail = (message) => {
  throw new MgError(message);
};

// A record is a plain object made by { name: value }. Its prototype is one shared empty object that
// itself has no prototype, so a record has no hidden fields like "toString". (A record with no
// prototype at all counts too.) Lists are arrays. Records made with this shared prototype keep fast
// property access in the engine, which a prototype-less object does not.
export const RECORD_PROTO = Object.create(null);
const protoOf = Object.getPrototypeOf;

export function newRecord() {
  return Object.create(RECORD_PROTO);
}

export function isRecord(v) {
  if (v === null || typeof v !== 'object') return false;
  const p = protoOf(v);
  return p === RECORD_PROTO || p === null;
}

export function show(v) {
  if (v === undefined) return 'nothing';
  if (typeof v === 'string') return `text "${v}"`;
  if (typeof v === 'number') return `number ${v}`;
  if (typeof v === 'boolean') return v ? 'yes (true)' : 'no (false)';
  if (Array.isArray(v)) return 'a list';
  if (isRecord(v)) return 'a record';
  return 'a value';
}

export function showUr(v) {
  if (v === undefined) return 'kuch nahi';
  if (typeof v === 'string') return `text "${v}"`;
  if (typeof v === 'number') return `number ${v}`;
  if (typeof v === 'boolean') return v ? 'sach (true)' : 'jhoot (false)';
  if (Array.isArray(v)) return 'ek list';
  if (isRecord(v)) return 'ek record';
  return 'ek value';
}

// Records have fixed fields. Reading or writing a field that was never made is an error.
function checkField(r, name) {
  if (!isRecord(r)) {
    fail({ en: `"${name}" is a field of a record, but this is ${show(r)}`, ur: `"${name}" record ka field hai, lekin ye ${showUr(r)} hai` });
  }
  if (Object.prototype.hasOwnProperty.call(r, name)) return;
  const names = Object.keys(r);
  const list = names.length ? `Its fields are: ${names.join(', ')}` : 'It has no fields';
  const listUr = names.length ? `Iske fields hain: ${names.join(', ')}` : 'Iske koi field nahi hai';
  throw new MgError({ en: `This record has no field "${name}". ${list}`, ur: `Is record mein field "${name}" nahi hai. ${listUr}` }, { hint: suggest(name, names) });
}

// The quick path: a real record that has the field with a value. Everything else (a missing field,
// a field that holds "nothing", something that is not a record) goes to checkField, which has the
// friendly errors.
export function getField(r, name) {
  if (r !== null && typeof r === 'object' && protoOf(r) === RECORD_PROTO) {
    const v = r[name];
    if (v !== undefined) return v;
  }
  checkField(r, name);
  return r[name];
}

export function setField(r, name, v) {
  if (r !== null && typeof r === 'object' && protoOf(r) === RECORD_PROTO && r[name] !== undefined) {
    r[name] = v;
    return;
  }
  checkField(r, name);
  r[name] = v;
}

// Conditions must be real yes/no values. Nothing else counts as true or false.
export function chk(v) {
  if (typeof v !== 'boolean') fail({ en: `I need yes or no (true or false) here, but got ${show(v)}`, ur: `Yahan sach ya jhoot chahiye, lekin ${showUr(v)} mila` });
  return v;
}

function needNumbers(a, b, op) {
  if (typeof a !== 'number' || typeof b !== 'number') {
    fail({ en: `"${op}" needs two numbers, but got ${show(a)} and ${show(b)}`, ur: `"${op}" ko do number chahiye, lekin ${showUr(a)} aur ${showUr(b)} mila` });
  }
}

export function add(a, b) {
  if (typeof a === 'number' && typeof b === 'number') return a + b;
  const plain = (x) => typeof x === 'string' || typeof x === 'number';
  if ((typeof a === 'string' || typeof b === 'string') && plain(a) && plain(b)) {
    return String(a) + String(b);
  }
  return fail({ en: `"+" cannot join ${show(a)} and ${show(b)}`, ur: `"+" ${showUr(a)} aur ${showUr(b)} ko nahi jod sakta` });
}

export function sub(a, b) {
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  needNumbers(a, b, '-');
  return a - b;
}

export function mul(a, b) {
  if (typeof a === 'number' && typeof b === 'number') return a * b;
  needNumbers(a, b, '*');
  return a * b;
}

export function div(a, b) {
  if (typeof a === 'number' && typeof b === 'number' && b !== 0) return a / b;
  needNumbers(a, b, '/');
  if (b === 0) fail({ en: 'Cannot divide by zero', ur: 'Zero se divide nahi ho sakta' });
  return a / b;
}

export function mod(a, b) {
  if (typeof a === 'number' && typeof b === 'number' && b !== 0) return a % b;
  needNumbers(a, b, '%');
  if (b === 0) fail({ en: 'Cannot divide by zero', ur: 'Zero se divide nahi ho sakta' });
  return a % b;
}

export function neg(a) {
  if (typeof a !== 'number') fail({ en: `"-" needs a number, but got ${show(a)}`, ur: `"-" ko number chahiye, lekin ${showUr(a)} mila` });
  return -a;
}

export function not(a) {
  return !chk(a);
}

export function eq(a, b) {
  return a === b;
}

export function ne(a, b) {
  return a !== b;
}

function needOrdered(a, b, op) {
  const ok = (typeof a === 'number' && typeof b === 'number') || (typeof a === 'string' && typeof b === 'string');
  if (!ok) fail({ en: `"${op}" needs two numbers (or two texts), but got ${show(a)} and ${show(b)}`, ur: `"${op}" ko do number (ya do text) chahiye, lekin ${showUr(a)} aur ${showUr(b)} mila` });
}

export function lt(a, b) {
  if (typeof a === 'number' && typeof b === 'number') return a < b;
  needOrdered(a, b, '<');
  return a < b;
}

export function le(a, b) {
  if (typeof a === 'number' && typeof b === 'number') return a <= b;
  needOrdered(a, b, '<=');
  return a <= b;
}

export function gt(a, b) {
  if (typeof a === 'number' && typeof b === 'number') return a > b;
  needOrdered(a, b, '>');
  return a > b;
}

export function ge(a, b) {
  if (typeof a === 'number' && typeof b === 'number') return a >= b;
  needOrdered(a, b, '>=');
  return a >= b;
}

// Operator name (used by bytecode and by the JS backend) -> function.
export const O = {
  RECORD_PROTO,
  CHK: chk, NEG: neg, NOT: not,
  ADD: add, SUB: sub, MUL: mul, DIV: div, MOD: mod,
  EQ: eq, NE: ne, LT: lt, LE: le, GT: gt, GE: ge,
};

// Source operator -> operator name.
export const OP_OF = {
  '+': 'ADD', '-': 'SUB', '*': 'MUL', '/': 'DIV', '%': 'MOD',
  '==': 'EQ', '!=': 'NE', '<': 'LT', '<=': 'LE', '>': 'GT', '>=': 'GE',
};
