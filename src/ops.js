// The meaning of every operator. The VM and the JavaScript backend both call these,
// so the two targets cannot drift apart on arithmetic, comparisons or type checks.

import { MgError, suggest } from './errors.js';

const fail = (message) => {
  throw new MgError(message);
};

// A record is a plain object with no prototype, made by { name: value }. Lists are arrays.
export function isRecord(v) {
  return v !== null && typeof v === 'object' && Object.getPrototypeOf(v) === null;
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

// Records have fixed fields. Reading or writing a field that was never made is an error.
function checkField(r, name) {
  if (!isRecord(r)) fail(`"${name}" is a field of a record, but this is ${show(r)}`);
  if (Object.prototype.hasOwnProperty.call(r, name)) return;
  const names = Object.keys(r);
  const list = names.length ? `Its fields are: ${names.join(', ')}` : 'It has no fields';
  throw new MgError(`This record has no field "${name}". ${list}`, { hint: suggest(name, names) });
}

export function getField(r, name) {
  checkField(r, name);
  return r[name];
}

export function setField(r, name, v) {
  checkField(r, name);
  r[name] = v;
}

// Conditions must be real yes/no values. Nothing else counts as true or false.
export function chk(v) {
  if (typeof v !== 'boolean') fail(`I need yes or no (true or false) here, but got ${show(v)}`);
  return v;
}

function needNumbers(a, b, op) {
  if (typeof a !== 'number' || typeof b !== 'number') {
    fail(`"${op}" needs two numbers, but got ${show(a)} and ${show(b)}`);
  }
}

export function add(a, b) {
  if (typeof a === 'number' && typeof b === 'number') return a + b;
  const plain = (x) => typeof x === 'string' || typeof x === 'number';
  if ((typeof a === 'string' || typeof b === 'string') && plain(a) && plain(b)) {
    return String(a) + String(b);
  }
  return fail(`"+" cannot join ${show(a)} and ${show(b)}`);
}

export function sub(a, b) {
  needNumbers(a, b, '-');
  return a - b;
}

export function mul(a, b) {
  needNumbers(a, b, '*');
  return a * b;
}

export function div(a, b) {
  needNumbers(a, b, '/');
  if (b === 0) fail('Cannot divide by zero');
  return a / b;
}

export function mod(a, b) {
  needNumbers(a, b, '%');
  if (b === 0) fail('Cannot divide by zero');
  return a % b;
}

export function neg(a) {
  if (typeof a !== 'number') fail(`"-" needs a number, but got ${show(a)}`);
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
  if (!ok) fail(`"${op}" needs two numbers (or two texts), but got ${show(a)} and ${show(b)}`);
}

export function lt(a, b) {
  needOrdered(a, b, '<');
  return a < b;
}

export function le(a, b) {
  needOrdered(a, b, '<=');
  return a <= b;
}

export function gt(a, b) {
  needOrdered(a, b, '>');
  return a > b;
}

export function ge(a, b) {
  needOrdered(a, b, '>=');
  return a >= b;
}

// Operator name (used by bytecode and by the JS backend) -> function.
export const O = {
  CHK: chk, NEG: neg, NOT: not,
  ADD: add, SUB: sub, MUL: mul, DIV: div, MOD: mod,
  EQ: eq, NE: ne, LT: lt, LE: le, GT: gt, GE: ge,
};

// Source operator -> operator name.
export const OP_OF = {
  '+': 'ADD', '-': 'SUB', '*': 'MUL', '/': 'DIV', '%': 'MOD',
  '==': 'EQ', '!=': 'NE', '<': 'LT', '<=': 'LE', '>': 'GT', '>=': 'GE',
};
