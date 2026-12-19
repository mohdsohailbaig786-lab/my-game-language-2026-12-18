// Step 5: a small stack machine. Each run (main code, one fn call tree, or one event
// handler) gets its own instruction budget, so a loop that never ends stops with a
// friendly message instead of freezing the page.

import { O, getField, setField, newRecord } from './ops.js';
import { OP, OPNAMES } from './compiler.js';
import { MgError } from './errors.js';

const MAX_DEPTH = 200;

// The BIN instruction names its operator by number; this turns the number into the function.
const BIN_FN = OPNAMES.map((name) => O[name]);

const STEPS_MSG = { en: 'This step runs too long in one go. Check that every while loop can end', ur: 'Ek step bahut lamba chal gaya. Check karein ki har while loop khatam ho sakta hai' };
const DEEP_MSG = { en: 'Too many functions are called inside each other. Check for a fn that calls itself forever', ur: 'Functions ek doosre ke andar bahut gehraai tak ja rahe hain. Check karein ki koi kaam khud ko bar bar call na kare' };

// One slot per local, filled with "nothing" until it is set. The first slots take the arguments.
function makeLocals(n, args) {
  const arr = [];
  for (let i = 0; i < n; i++) arr.push(i < args.length ? args[i] : undefined);
  return arr;
}

// The error for a step that runs too long. It points at the statement that was running (the same
// place the JavaScript backend reports), not at one instruction in the middle of it.
function stepsError(chunk, ip) {
  const err = new MgError(STEPS_MSG);
  err.line = chunk.slines[ip / 3] || chunk.lines[ip / 3] || 0;
  err.col = chunk.scols[ip / 3] || chunk.cols[ip / 3] || 0;
  return err;
}

export class VM {
  constructor(program, host, { budget = 200000 } = {}) {
    this.p = program;
    this.host = host;
    this.budget = budget;
    this.globals = new Array(program.globalCount).fill(undefined);
    this.scene = -1; // index of the scene on screen, -1 before the first one starts
    this.pending = null; // scene index waiting to be entered (set by "switch")
    // Each game function the program calls is looked up once here, not on every call.
    this.hostFns = program.hosts.map((name) => (typeof host.bind === 'function' ? host.bind(name) : (...args) => host.call(name, args)));
    // The event handlers of each kind, in the order written, so an event does not scan all of them.
    this.byKind = new Map();
    for (const h of program.handlers) {
      if (!this.byKind.has(h.kind)) this.byKind.set(h.kind, []);
      this.byKind.get(h.kind).push(h);
    }
  }

  exec(chunk, args) {
    const consts = this.p.consts;
    const fieldNames = this.p.fieldNames;
    const fns = this.p.fns;
    const globals = this.globals;
    const hostFns = this.hostFns;
    const st = [];
    // The frame that is running is kept in these variables. The frames that are waiting (the
    // callers) are kept in three lists, so a call does not make an object.
    let cur = chunk;
    let code = chunk.code;
    let locals = makeLocals(chunk.nslots, args);
    let ip = 0;
    const waitChunk = [];
    const waitIp = [];
    const waitLocals = [];
    let steps = this.budget;
    let at = 0;
    try {
      for (;;) {
        if (--steps < 0) throw stepsError(cur, ip);
        at = ip;
        const op = code[at];
        const a = code[at + 1];
        ip = at + 3;
        switch (op) {
          case OP.CONST:
            st.push(consts[a]);
            break;
          case OP.LOADL:
            st.push(locals[a]);
            break;
          case OP.STOREL:
            locals[a] = st.pop();
            break;
          case OP.LOADG:
            st.push(globals[a]);
            break;
          case OP.STOREG:
            globals[a] = st.pop();
            break;
          case OP.BIN: {
            const y = st.pop();
            const x = st.pop();
            let r;
            // Two numbers are the common case, so the usual operators are done right here. The
            // zero cases and every other kind of value go to the full check in ops.js.
            if (typeof x === 'number' && typeof y === 'number') {
              switch (a) {
                case 0: r = x + y; break;
                case 1: r = x - y; break;
                case 2: r = x * y; break;
                case 3: r = y !== 0 ? x / y : BIN_FN[3](x, y); break;
                case 4: r = y !== 0 ? x % y : BIN_FN[4](x, y); break;
                case 5: r = x === y; break;
                case 6: r = x !== y; break;
                case 7: r = x < y; break;
                case 8: r = x <= y; break;
                case 9: r = x > y; break;
                default: r = x >= y; break;
              }
            } else {
              r = BIN_FN[a](x, y);
            }
            st.push(r);
            break;
          }
          case OP.NEG:
            st.push(O.NEG(st.pop()));
            break;
          case OP.NOT:
            st.push(O.NOT(st.pop()));
            break;
          case OP.CHK:
            st.push(O.CHK(st.pop()));
            break;
          case OP.JF: {
            const v = st.pop();
            if (v === false) ip = a;
            else if (v !== true) O.CHK(v);
            break;
          }
          case OP.JFK: {
            const v = st[st.length - 1];
            if (v === false) ip = a;
            else if (v === true) st.pop();
            else O.CHK(v);
            break;
          }
          case OP.JTK: {
            const v = st[st.length - 1];
            if (v === true) ip = a;
            else if (v === false) st.pop();
            else O.CHK(v);
            break;
          }
          case OP.JMP:
            ip = a;
            break;
          case OP.CALLU: {
            const b = code[at + 2];
            if (waitChunk.length + 1 >= MAX_DEPTH) throw new MgError(DEEP_MSG);
            const fn = fns[a];
            // The arguments move from the stack straight into the new frame's locals.
            const base = st.length - b;
            const nl = [];
            for (let i = 0; i < b; i++) nl.push(st[base + i]);
            for (let i = b; i < fn.nslots; i++) nl.push(undefined);
            st.length = base;
            waitChunk.push(cur);
            waitIp.push(ip);
            waitLocals.push(locals);
            cur = fn;
            code = fn.code;
            locals = nl;
            ip = 0;
            break;
          }
          case OP.CALLH: {
            const b = code[at + 2];
            const fn = hostFns[a];
            let r;
            switch (b) {
              case 0: r = fn(); break;
              case 1: r = fn(st.pop()); break;
              case 2: {
                const y = st.pop();
                r = fn(st.pop(), y);
                break;
              }
              default: {
                const base = st.length - b;
                const argv = st.slice(base);
                st.length = base;
                r = fn(...argv);
              }
            }
            st.push(r);
            break;
          }
          case OP.RET: {
            const v = st.pop();
            if (waitChunk.length === 0) return v;
            cur = waitChunk.pop();
            code = cur.code;
            ip = waitIp.pop();
            locals = waitLocals.pop();
            st.push(v);
            break;
          }
          case OP.POP:
            st.pop();
            break;
          case OP.GETF:
            st.push(getField(st.pop(), fieldNames[a]));
            break;
          case OP.SETF: {
            const v = st.pop();
            setField(st.pop(), fieldNames[a], v);
            break;
          }
          case OP.MKREC: {
            const b = code[at + 2];
            const names = this.p.shapes[a];
            const r = newRecord();
            const base = st.length - b;
            for (let i = 0; i < b; i++) r[names[i]] = st[base + i];
            st.length = base;
            st.push(r);
            break;
          }
          case OP.SWITCH:
            this.pending = a;
            break;
          default:
            throw new MgError({ en: 'Internal error: unknown step in the program', ur: 'Andruni galti: program mein na-maloom step hai' });
        }
      }
    } catch (err) {
      if (err instanceof MgError && !err.lang) err.lang = this.p.dialect || 'en';
      if (err instanceof MgError && !err.line) {
        err.line = cur.lines[at / 3] || 0;
        err.col = cur.cols[at / 3] || 0;
      }
      throw err;
    }
  }

  sceneName() {
    return this.scene < 0 ? '' : this.p.sceneNames[this.scene];
  }

  // Enters the pending scene, then any scene that its enter block switches to.
  // The hop limit stops two scenes that switch to each other forever.
  applyPending() {
    let hops = 0;
    while (this.pending !== null) {
      hops++;
      if (hops > 50) {
        const e = new MgError({ en: 'The screens keep switching to each other. Check that a "switch" is not run again and again', ur: 'Manzarein bar bar ek doosre par badal rahi hain. Check karein ki "badlo" bar bar na chal raha ho' });
        e.lang = this.p.dialect || 'en';
        throw e;
      }
      const to = this.pending;
      this.pending = null;
      this.scene = to;
      this.host.clearParticles?.();
      const enter = this.p.enters[to];
      if (enter) this.exec(enter, []);
    }
  }

  runMain() {
    this.exec(this.p.main, []);
    // The first scene written in the file starts, unless the top of the file already switched.
    if (this.scene < 0 && this.pending === null && this.p.enters.length > 0) this.pending = 0;
    this.applyPending();
  }

  event(kind, key) {
    const from = this.scene;
    const list = this.byKind.get(kind);
    if (list === undefined) return;
    for (const h of list) {
      if (kind === 'key' && h.key !== key) continue;
      if (h.scene !== null && h.scene !== this.scene) continue;
      this.exec(h, []);
      this.applyPending();
      // The screen changed, so the rest of this event belongs to the old screen and is skipped.
      if (this.scene !== from) break;
    }
  }
}
