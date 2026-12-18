// Step 5: a small stack machine. Each run (main code, one fn call tree, or one event
// handler) gets its own instruction budget, so a loop that never ends stops with a
// friendly message instead of freezing the page.

import { O, getField, setField } from './ops.js';
import { OP, OPNAMES } from './compiler.js';
import { MgError } from './errors.js';

const MAX_DEPTH = 200;

function makeLocals(n, args) {
  const arr = new Array(n).fill(undefined);
  for (let i = 0; i < args.length; i++) arr[i] = args[i];
  return arr;
}

export class VM {
  constructor(program, host, { budget = 200000 } = {}) {
    this.p = program;
    this.host = host;
    this.budget = budget;
    this.globals = new Array(program.globalCount).fill(undefined);
    this.scene = -1; // index of the scene on screen, -1 before the first one starts
    this.pending = null; // scene index waiting to be entered (set by "switch")
  }

  exec(chunk, args) {
    const st = [];
    let f = { chunk, ip: 0, locals: makeLocals(chunk.nslots, args) };
    const frames = [f];
    let steps = this.budget;
    let at = 0;
    try {
      for (;;) {
        if (--steps < 0) {
          throw new MgError({ en: 'This step runs too long in one go. Check that every while loop can end', ur: 'Ek step bahut lamba chal gaya. Check karein ki har while loop khatam ho sakta hai' });
        }
        at = f.ip;
        const code = f.chunk.code;
        const op = code[at];
        const a = code[at + 1];
        const b = code[at + 2];
        f.ip = at + 3;
        switch (op) {
          case OP.CONST:
            st.push(this.p.consts[a]);
            break;
          case OP.LOADL:
            st.push(f.locals[a]);
            break;
          case OP.STOREL:
            f.locals[a] = st.pop();
            break;
          case OP.LOADG:
            st.push(this.globals[a]);
            break;
          case OP.STOREG:
            this.globals[a] = st.pop();
            break;
          case OP.BIN: {
            const y = st.pop();
            const x = st.pop();
            st.push(O[OPNAMES[a]](x, y));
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
          case OP.JF:
            if (O.CHK(st.pop()) === false) f.ip = a;
            break;
          case OP.JFK:
            if (O.CHK(st[st.length - 1]) === false) f.ip = a;
            else st.pop();
            break;
          case OP.JTK:
            if (O.CHK(st[st.length - 1]) === true) f.ip = a;
            else st.pop();
            break;
          case OP.JMP:
            f.ip = a;
            break;
          case OP.CALLU: {
            const args = st.splice(st.length - b, b);
            if (frames.length >= MAX_DEPTH) {
              throw new MgError({ en: 'Too many functions are called inside each other. Check for a fn that calls itself forever', ur: 'Functions ek doosre ke andar bahut gehraai tak ja rahe hain. Check karein ki koi kaam khud ko bar bar call na kare' });
            }
            const fn = this.p.fns[a];
            f = { chunk: fn, ip: 0, locals: makeLocals(fn.nslots, args) };
            frames.push(f);
            break;
          }
          case OP.CALLH: {
            const args = st.splice(st.length - b, b);
            st.push(this.host.call(this.p.hosts[a], args));
            break;
          }
          case OP.RET: {
            const v = st.pop();
            frames.pop();
            if (frames.length === 0) return v;
            f = frames[frames.length - 1];
            st.push(v);
            break;
          }
          case OP.POP:
            st.pop();
            break;
          case OP.GETF:
            st.push(getField(st.pop(), this.p.fieldNames[a]));
            break;
          case OP.SETF: {
            const v = st.pop();
            setField(st.pop(), this.p.fieldNames[a], v);
            break;
          }
          case OP.MKREC: {
            const vals = st.splice(st.length - b, b);
            const names = this.p.shapes[a];
            const r = Object.create(null);
            names.forEach((n, i) => {
              r[n] = vals[i];
            });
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
      if (err instanceof MgError && !err.line && f) {
        err.line = f.chunk.lines[at / 3] || 0;
        err.col = f.chunk.cols[at / 3] || 0;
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
    for (const h of this.p.handlers) {
      if (h.kind !== kind) continue;
      if (kind === 'key' && h.key !== key) continue;
      if (h.scene !== null && h.scene !== this.scene) continue;
      this.exec(h, []);
      this.applyPending();
      // The screen changed, so the rest of this event belongs to the old screen and is skipped.
      if (this.scene !== from) break;
    }
  }
}
