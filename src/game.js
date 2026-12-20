// Game API: the built-in functions a program can call, drawing on a canvas-like
// context, keyboard and pointer input, seeded random numbers, sound, the saved best
// score, and deterministic record and replay of every frame's input.

import { MgError } from './errors.js';
import { show, isRecord, showUr } from './ops.js';
import { buildSprite, buildAnimation, MAX_SPRITES } from './sprites.js';
import { SOUNDS, soundNames, playTones } from './sounds.js';

export const WIDTH = 320;
export const HEIGHT = 400;
export const STEP_MS = 1000 / 60;
const BEST_KEY = 'mirza-best';
const MAX_RANGE = 100000;
// Particles: the most dots alive at once, the most one burst can make, and the longest life.
export const MAX_PARTICLES = 300;
export const MAX_BURST = 60;
export const MAX_LIFE = 120;

// Small, fast, seeded generator (mulberry32). Same seed gives the same numbers every time.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const WANT = { n: 'a number', s: 'some text', l: 'a list' };
const WANT_UR = { n: 'ek number', s: 'kuch text', l: 'ek list' };

function checkArg(name, kind, v, i) {
  if (kind === 'a') return;
  const ok = kind === 'n' ? typeof v === 'number' : kind === 's' ? typeof v === 'string' : Array.isArray(v);
  if (!ok) {
    throw new MgError({ en: `"${name}" needs ${WANT[kind]} for value ${i + 1}, but got ${show(v)}`, ur: `"${name}" ko value ${i + 1} ke liye ${WANT_UR[kind]} chahiye, lekin ${showUr(v)} mila` });
  }
}

// True when the value is the kind the function wants. A wrong one goes to checkArg for the message.
function okKind(kind, v) {
  return kind === 'a' || (kind === 'n' ? typeof v === 'number' : kind === 's' ? typeof v === 'string' : Array.isArray(v));
}

function fmt(v) {
  if (Array.isArray(v)) return `[${v.map(fmt).join(', ')}]`;
  if (v === undefined) return 'nothing';
  if (isRecord(v)) {
    const keys = Object.keys(v);
    return keys.length ? `{ ${keys.map((k) => `${k}: ${fmt(v[k])}`).join(', ')} }` : '{}';
  }
  return String(v);
}

function index(list, i, name) {
  if (!Number.isInteger(i) || i < 0 || i >= list.length) {
    throw new MgError({ en: `"${name}" position ${i} is outside the list (its size is ${list.length})`, ur: `"${name}" ki position ${i} list se bahar hai (list ka size ${list.length} hai)` });
  }
  return i;
}

// [name, argument kinds (a = any, n = number, s = text, l = list), implementation]
const DEFS = [
  ['print', 'a', (g, v) => g.print(fmt(v))],
  ['clear', 's', (g, c) => g.clear(c)],
  ['rect', 'nnnns', (g, x, y, w, h, c) => g.rect(x, y, w, h, c)],
  ['circle', 'nnns', (g, x, y, r, c) => g.circle(x, y, r, c)],
  ['text', 'snns', (g, s, x, y, c) => g.text(s, x, y, c)],
  ['keyDown', 's', (g, k) => g.frameKeys.has(k)],
  ['pointerX', '', (g) => g.pointer.x],
  ['pointerY', '', (g) => g.pointer.y],
  ['pointerDown', '', (g) => g.pointer.down],
  ['hit', 'nnnnnnnn', (g, ax, ay, aw, ah, bx, by, bw, bh) =>
    ax < bx + bw && bx < ax + aw && ay < by + bh && by < ay + ah],
  ['near', 'nnnnn', (g, ax, ay, bx, by, r) => (ax - bx) ** 2 + (ay - by) ** 2 <= r * r],
  ['rand', '', (g) => g.random()],
  ['randInt', 'nn', (g, lo, hi) => {
    const a = Math.ceil(lo);
    const b = Math.floor(hi);
    if (b < a) throw new MgError({ en: '"randInt" needs the smaller number first', ur: '"randInt" ko pehle chhota number chahiye' });
    return a + Math.floor(g.random() * (b - a + 1));
  }],
  ['beep', 'nn', (g, freq, ms) => g.beep(freq, ms)],
  ['sound', 's', (g, name) => g.sound(name)],
  ['sprite', 'sa', (g, grid, palette) => g.addSprite(grid, palette)],
  ['animSprite', 'sa', (g, grid, palette) => g.addAnimSprite(grid, palette)],
  ['drawSprite', 'nnnn', (g, n, x, y, scale) => g.drawSprite(n, x, y, scale)],
  ['drawFrame', 'nnnnn', (g, n, f, x, y, scale) => g.drawFrame(n, f, x, y, scale)],
  ['animFrame', 'nn', (g, n, every) => g.animFrame(n, every)],
  ['spriteFrames', 'n', (g, n) => g.spriteOf(n, 'spriteFrames').frames.length],
  ['spriteWidth', 'n', (g, n) => g.spriteOf(n, 'spriteWidth').width],
  ['spriteHeight', 'n', (g, n) => g.spriteOf(n, 'spriteHeight').height],
  ['tileAt', 'nnn', (g, n, col, row) => {
    const color = g.spriteOf(n, 'tileAt').cells[row]?.[col];
    return typeof color === 'string' ? color : '';
  }],
  ['bestScore', '', (g) => g.best()],
  ['saveBest', 'n', (g, n) => g.saveBest(n)],
  ['ease', 'nnn', (g, a, b, t) => a + (b - a) * (1 - (1 - Math.min(1, Math.max(0, t))) ** 3)],
  ['shake', 'n', (g, amount) => g.shake(amount)],
  ['range', 'nn', (g, from, to) => {
    const lo = Math.ceil(from);
    const hi = Math.ceil(to);
    if (hi - lo > MAX_RANGE) {
      throw new MgError({ en: `"range" can make at most ${MAX_RANGE} numbers, but this would make ${hi - lo}`, ur: `"range" zyada se zyada ${MAX_RANGE} numbers bana sakta hai, lekin ye ${hi - lo} banata` });
    }
    const out = [];
    for (let i = lo; i < hi; i++) out.push(i);
    return out;
  }],
  ['frameCount', '', (g) => g.frames],
  // Portal events: they only tell the page's hooks something; the game itself does not change.
  ['reportGameOver', 'n', (g, score) => g.gameOver(score)],
  ['adBreak', '', (g) => g.requestAdBreak()],
  ['burst', 'nnsnn', (g, x, y, color, count, life) => g.burst(x, y, color, count, life)],
  ['particleCount', '', (g) => g.particles.length],
  ['_loopSize', 'a', (g, v) => {
    if (!Array.isArray(v)) throw new MgError({ en: `The loop after "in" needs a list, but got ${show(v)}`, ur: `"mein" ke baad loop ko list chahiye, lekin ${showUr(v)} mila` });
    return v.length;
  }],
  ['clamp', 'nnn', (g, v, lo, hi) => Math.min(hi, Math.max(lo, v))],
  ['min', 'nn', (g, a, b) => Math.min(a, b)],
  ['max', 'nn', (g, a, b) => Math.max(a, b)],
  ['abs', 'n', (g, v) => Math.abs(v)],
  ['sign', 'n', (g, v) => (v > 0 ? 1 : v < 0 ? -1 : 0)],
  ['distance', 'nnnn', (g, ax, ay, bx, by) => Math.hypot(ax - bx, ay - by)],
  ['inside', 'nnnnnn', (g, px, py, x, y, w, h) => px >= x && px < x + w && py >= y && py < y + h],
  ['timerSet', 'sn', (g, name, frames) => g.timerSet(name, frames)],
  ['timerLeft', 's', (g, name) => g.timerLeft(name)],
  ['timerDone', 's', (g, name) => g.timerLeft(name) <= 0],
  ['currentScene', '', (g) => (g.vm ? g.vm.sceneName() : '')],
  ['newList', '', () => []],
  ['push', 'la', (g, l, v) => {
    l.push(v);
  }],
  ['size', 'l', (g, l) => l.length],
  ['at', 'ln', (g, l, i) => l[index(l, i, 'at')]],
  ['setAt', 'lna', (g, l, i, v) => {
    l[index(l, i, 'setAt')] = v;
  }],
  ['removeLast', 'l', (g, l) => {
    if (l.length === 0) throw new MgError({ en: '"removeLast" needs a list that is not empty', ur: '"removeLast" ko aisi list chahiye jo khali na ho' });
    l.pop();
  }],
  // Lists: take a value out, look for a value, sort and shuffle. Shuffle uses the seeded random numbers.
  ['popLast', 'l', (g, l) => {
    if (l.length === 0) throw new MgError({ en: '"popLast" needs a list that is not empty', ur: '"popLast" ko aisi list chahiye jo khali na ho' });
    return l.pop();
  }],
  ['removeAt', 'ln', (g, l, i) => {
    index(l, i, 'removeAt');
    return l.splice(i, 1)[0];
  }],
  ['contains', 'la', (g, l, v) => l.includes(v)],
  ['indexOf', 'la', (g, l, v) => l.indexOf(v)],
  ['sort', 'l', (g, l) => {
    const numbers = l.every((v) => typeof v === 'number');
    const texts = l.every((v) => typeof v === 'string');
    if (!numbers && !texts) {
      throw new MgError({ en: '"sort" needs a list of numbers, or a list of texts (not a mix)', ur: '"sort" ko ya numbers ki list chahiye, ya texts ki list (mix nahi)' });
    }
    l.sort(numbers ? (a, b) => a - b : (a, b) => (a < b ? -1 : a > b ? 1 : 0));
  }],
  ['shuffle', 'l', (g, l) => {
    for (let i = l.length - 1; i > 0; i--) {
      const j = Math.floor(g.random() * (i + 1));
      [l[i], l[j]] = [l[j], l[i]];
    }
  }],
  // Texts: length, and joining a list of numbers or texts with a separator.
  ['textLength', 's', (g, s) => s.length],
  ['join', 'ls', (g, l, sep) => {
    if (!l.every((v) => typeof v === 'number' || typeof v === 'string')) {
      throw new MgError({ en: '"join" needs a list of numbers or texts', ur: '"join" ko numbers ya texts ki list chahiye' });
    }
    return l.map(String).join(sep);
  }],
  // Numbers: rounding, square root and the sine and cosine (in radians).
  ['floor', 'n', (g, v) => Math.floor(v)],
  ['ceil', 'n', (g, v) => Math.ceil(v)],
  ['round', 'n', (g, v) => Math.round(v)],
  ['sqrt', 'n', (g, v) => {
    if (v < 0) throw new MgError({ en: `"sqrt" needs a number of 0 or more, but got ${v}`, ur: `"sqrt" ko 0 ya usse zyada ka number chahiye, lekin ${v} mila` });
    return Math.sqrt(v);
  }],
  ['sin', 'n', (g, v) => Math.sin(v)],
  ['cos', 'n', (g, v) => Math.cos(v)],
  ['pow', 'nn', (g, a, b) => Math.pow(a, b)],
  ['lerp', 'nnn', (g, a, b, t) => a + (b - a) * t],
  ['atan2', 'nn', (g, y, x) => Math.atan2(y, x)],
  ['wrap', 'nnn', (g, v, lo, hi) => {
    if (hi <= lo) throw new MgError({ en: '"wrap" needs hi to be more than lo', ur: '"wrap" ko chahiye ki hi, lo se bada ho' });
    const span = hi - lo;
    return ((v - lo) % span + span) % span + lo;
  }],
  ['upper', 's', (g, s) => s.toUpperCase()],
  ['lower', 's', (g, s) => s.toLowerCase()],
  ['sum', 'l', (g, l) => {
    if (!l.every((v) => typeof v === 'number')) {
      throw new MgError({ en: '"sum" needs a list of numbers', ur: '"sum" ko numbers ki list chahiye' });
    }
    return l.reduce((a, b) => a + b, 0);
  }],
  ['reverse', 'l', (g, l) => {
    l.reverse();
  }],
  ['average', 'l', (g, l) => {
    if (l.length === 0 || !l.every((v) => typeof v === 'number')) {
      throw new MgError({ en: '"average" needs a list of numbers with at least one value', ur: '"average" ko kam se kam ek number wali list chahiye' });
    }
    return l.reduce((a, b) => a + b, 0) / l.length;
  }],
  ['largest', 'l', (g, l) => {
    if (l.length === 0 || !l.every((v) => typeof v === 'number')) {
      throw new MgError({ en: '"largest" needs a list of numbers with at least one value', ur: '"largest" ko kam se kam ek number wali list chahiye' });
    }
    return l.reduce((a, b) => (b > a ? b : a));
  }],
  ['smallest', 'l', (g, l) => {
    if (l.length === 0 || !l.every((v) => typeof v === 'number')) {
      throw new MgError({ en: '"smallest" needs a list of numbers with at least one value', ur: '"smallest" ko kam se kam ek number wali list chahiye' });
    }
    return l.reduce((a, b) => (b < a ? b : a));
  }],
  ['countOf', 'la', (g, l, v) => l.filter((x) => x === v).length],
  ['filledList', 'na', (g, n, v) => {
    if (!Number.isInteger(n) || n < 0 || n > 100000) {
      throw new MgError({ en: `"filledList" needs a whole number from 0 to 100000, but got ${n}`, ur: `"filledList" ko 0 se 100000 tak poora number chahiye, lekin ${n} mila` });
    }
    return Array.from({ length: n }, () => v);
  }],
  ['trim', 's', (g, s) => s.trim()],
  ['startsWith', 'ss', (g, s, p) => s.startsWith(p)],
  ['endsWith', 'ss', (g, s, p) => s.endsWith(p)],
  ['repeatText', 'sn', (g, s, n) => {
    if (!Number.isInteger(n) || n < 0 || n > 1000) {
      throw new MgError({ en: `"repeatText" needs a whole number from 0 to 1000, but got ${n}`, ur: `"repeatText" ko 0 se 1000 tak poora number chahiye, lekin ${n} mila` });
    }
    return s.repeat(n);
  }],
  ['toNumber', 's', (g, s) => {
    const v = Number(s);
    if (s.trim() === '' || Number.isNaN(v)) {
      throw new MgError({ en: `"toNumber" needs text with a number in it, but got "${s}"`, ur: `"toNumber" ko number wala text chahiye, lekin "${s}" mila` });
    }
    return v;
  }],
  ['toText', 'a', (g, v) => (typeof v === 'string' ? v : fmt(v))],
  ['pi', '', () => Math.PI],
  ['radians', 'n', (g, d) => (d * Math.PI) / 180],
  ['degrees', 'n', (g, r) => (r * 180) / Math.PI],
  ['chance', 'n', (g, p) => g.random() < p],
  ['between', 'nnn', (g, v, lo, hi) => v >= lo && v <= hi],
  ['pickRandom', 'l', (g, l) => {
    if (l.length === 0) {
      throw new MgError({ en: '"pickRandom" needs a list with at least one value', ur: '"pickRandom" ko kam se kam ek value wali list chahiye' });
    }
    return l[Math.floor(g.random() * l.length)];
  }],
  ['replaceText', 'sss', (g, s, from, to) => {
    if (from === '') {
      throw new MgError({ en: '"replaceText" needs some text to replace, but the first part is empty', ur: '"replaceText" ko woh text chahiye jo badalna hai, lekin pehla hissa khali hai' });
    }
    return s.split(from).join(to);
  }],
  ['containsText', 'ss', (g, s, part) => s.includes(part)],
  ['tan', 'n', (g, v) => Math.tan(v)],
  ['randFloat', 'nn', (g, lo, hi) => {
    if (hi < lo) throw new MgError({ en: '"randFloat" needs the smaller number first', ur: '"randFloat" ko pehle chhota number chahiye' });
    return lo + g.random() * (hi - lo);
  }],
  ['copyList', 'l', (g, l) => l.slice()],
  ['insertAt', 'lna', (g, l, i, v) => {
    if (!Number.isInteger(i) || i < 0 || i > l.length) {
      throw new MgError({ en: `"insertAt" position ${i} is outside the list (its size is ${l.length})`, ur: `"insertAt" ki position ${i} list se bahar hai (list ka size ${l.length} hai)` });
    }
    l.splice(i, 0, v);
  }],
  ['swapAt', 'lnn', (g, l, i, j) => {
    index(l, i, 'swapAt');
    index(l, j, 'swapAt');
    [l[i], l[j]] = [l[j], l[i]];
  }],
  ['fixed', 'nn', (g, v, digits) => {
    if (!Number.isInteger(digits) || digits < 0 || digits > 10) {
      throw new MgError({ en: `"fixed" needs digits from 0 to 10, but got ${digits}`, ur: `"fixed" ko 0 se 10 tak digits chahiye, lekin ${digits} mila` });
    }
    return v.toFixed(digits);
  }],
  ['log', 'n', (g, v) => {
    if (v <= 0) throw new MgError({ en: `"log" needs a number above 0, but got ${v}`, ur: `"log" ko 0 se bada number chahiye, lekin ${v} mila` });
    return Math.log(v);
  }],
  ['sliceList', 'lnn', (g, l, from, to) => {
    if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to > l.length || from > to) {
      throw new MgError({ en: `"sliceList" needs positions from 0 up to the list size (${l.length}), with the first one not bigger than the second`, ur: `"sliceList" ko 0 se list ke size (${l.length}) tak ki positions chahiye, aur pehli wali doosri se bari na ho` });
    }
    return l.slice(from, to);
  }],
  ['letterAt', 'sn', (g, s, i) => {
    if (!Number.isInteger(i) || i < 0 || i >= s.length) {
      throw new MgError({ en: `"letterAt" position ${i} is outside the text (its length is ${s.length})`, ur: `"letterAt" ki position ${i} text se bahar hai (text ki length ${s.length} hai)` });
    }
    return s[i];
  }],
  ['padLeft', 'sns', (g, s, n, fill) => {
    if (!Number.isInteger(n) || n < 0) {
      throw new MgError({ en: `"padLeft" needs a width of 0 or more, but got ${n}`, ur: `"padLeft" ko 0 ya usse zyada ki chaudai chahiye, lekin ${n} mila` });
    }
    if (fill.length !== 1) {
      throw new MgError({ en: '"padLeft" needs a fill text of exactly one letter', ur: '"padLeft" ko ek hi harf ka fill text chahiye' });
    }
    return s.padStart(n, fill);
  }],
];

const TABLE = new Map(DEFS.map(([name, sig, fn]) => [name, { sig, fn }]));

// Name -> number of values. The resolver uses this to check every call.
export const BUILTINS = new Map(DEFS.map(([name, sig]) => [name, sig.length]));

export class Game {
  constructor({
    ctx = null,
    width = WIDTH,
    height = HEIGHT,
    seed = 1,
    storage = null,
    reducedMotion = false,
    audioCtor = null,
    onPrint = null,
    muted = false,
    hooks = null,
  } = {}) {
    this.ctx = ctx;
    this.width = width;
    this.height = height;
    this.seed = seed;
    this.random = mulberry32(seed);
    this.storage = storage;
    this.reducedMotion = reducedMotion;
    this.audioCtor = audioCtor;
    this.onPrint = onPrint;
    this.audio = null;
    this.muted = muted; // when true, beep() and sound() stay quiet (the game logic is the same)
    this.bestMem = 0;
    this.bound = new Map(); // name -> the checked function, made once by bind()
    this.keys = new Set();
    // Keys that count as held during the current step: held now, or pressed since the last step.
    this.frameKeys = new Set();
    this.pointer = { x: 0, y: 0, down: false };
    this.pendingKeys = [];
    this.pendingTouches = 0;
    this.frames = 0;
    this.shakeAmount = 0;
    this.recording = null;
    this.timers = new Map(); // name -> frame number when the timer ends
    this.sprites = []; // sprites made by sprite(), numbered from 0
    this.particles = []; // dots made by burst(), alive until their life runs out
    this.vm = null;
    this.hooks = hooks; // portal hooks (see web/portal.js): gameOver(score), adBreak(done)
    this.adRequested = false; // set by adBreak(); the loop takes it and shows the ad break
  }

  // The game reports that it is over. Only the page's hook reacts; the game logic is the same.
  gameOver(score) {
    if (this.hooks && typeof this.hooks.gameOver === 'function') this.hooks.gameOver(score);
  }

  // The game asks for a natural break (for example between levels). The loop pauses for it.
  requestAdBreak() {
    this.adRequested = true;
  }

  addSprite(grid, palette) {
    return this.keepSprite(buildSprite(grid, palette));
  }

  addAnimSprite(grid, palette) {
    return this.keepSprite(buildAnimation(grid, palette));
  }

  keepSprite(sp) {
    if (this.sprites.length >= MAX_SPRITES) {
      throw new MgError({ en: `A game can make at most ${MAX_SPRITES} sprites. Make each sprite once at the top, not inside every frame`, ur: `Ek game mein zyada se zyada ${MAX_SPRITES} sprites ban sakte hain. Har sprite upar ek baar banayein, every frame ke andar nahi` });
    }
    this.sprites.push(sp);
    return this.sprites.length - 1;
  }

  spriteOf(n, name) {
    if (!Number.isInteger(n) || n < 0 || n >= this.sprites.length) {
      throw new MgError({ en: `"${name}" needs a sprite made with sprite(), but there is no sprite number ${n}`, ur: `"${name}" ko sprite() se bana hua sprite chahiye, lekin sprite number ${n} nahi hai` });
    }
    return this.sprites[n];
  }

  drawSprite(n, x, y, scale) {
    this.drawCells(this.spriteOf(n, 'drawSprite').cells, x, y, scale, 'drawSprite');
  }

  // Draws one picture of an animated sprite. The frame number wraps, so 5 on a 4-frame sprite is frame 1.
  drawFrame(n, f, x, y, scale) {
    const sp = this.spriteOf(n, 'drawFrame');
    const k = sp.frames.length;
    const i = ((Math.floor(f) % k) + k) % k;
    this.drawCells(sp.frames[i], x, y, scale, 'drawFrame');
  }

  // Which picture to show now: it changes every `every` frames and goes round again at the end.
  animFrame(n, every) {
    const sp = this.spriteOf(n, 'animFrame');
    if (!(every >= 1)) {
      throw new MgError({ en: '"animFrame" needs a gap of 1 or more frames, like 6 for a new picture every 6 frames', ur: '"animFrame" ko 1 ya usse zyada frames ka gap chahiye, jaise har 6 frames par nayi tasveer ke liye 6' });
    }
    return Math.floor(this.frames / every) % sp.frames.length;
  }

  drawCells(cells, x, y, scale, name) {
    if (scale < 1) throw new MgError({ en: `"${name}" needs a scale of 1 or more`, ur: `"${name}" ko scale 1 ya usse zyada chahiye` });
    if (!this.ctx) return;
    const o = this.offset();
    const ctx = this.ctx;
    const x0 = x + o;
    const y0 = y + o;
    for (let r = 0; r < cells.length; r++) {
      const row = cells[r];
      for (let c = 0; c < row.length; c++) {
        const color = row[c];
        if (color === null) continue;
        ctx.fillStyle = color;
        ctx.fillRect(x0 + c * scale, y0 + r * scale, scale, scale);
      }
    }
  }

  attach(vm) {
    this.vm = vm;
  }

  // A burst of dots from (x, y). Each dot gets a random speed and direction from the seeded
  // random numbers, so the same run always makes the same dots. Too many dots are cut down:
  // at most MAX_BURST per burst, and MAX_PARTICLES alive at once. Life is in frames.
  burst(x, y, color, count, life) {
    const room = MAX_PARTICLES - this.particles.length;
    const n = Math.max(0, Math.min(Math.floor(count), MAX_BURST, room));
    const max = Math.min(MAX_LIFE, Math.max(1, Math.floor(life)));
    for (let i = 0; i < n; i++) {
      this.particles.push({
        x,
        y,
        vx: (this.random() * 2 - 1) * 2.5,
        vy: (this.random() * 2 - 1) * 2.5 - 1,
        life: max,
        max,
        color,
      });
    }
  }

  // Moves every dot one frame and drops the ones whose life is over.
  stepParticles() {
    if (this.particles.length === 0) return;
    // The live dots are packed to the front of the same list, so no new list is made each frame.
    const list = this.particles;
    let n = 0;
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.08;
      p.life -= 1;
      if (p.life > 0) list[n++] = p;
    }
    list.length = n;
  }

  // Draws the dots on top of the frame. With reduced motion they are still counted and moved
  // (so the game stays the same), but not drawn.
  drawParticles() {
    if (!this.ctx || this.reducedMotion || this.particles.length === 0) return;
    const c = this.ctx;
    const o = this.offset();
    for (const p of this.particles) {
      c.globalAlpha = p.life / p.max;
      c.fillStyle = p.color;
      c.fillRect(p.x + o, p.y + o, 3, 3);
    }
    c.globalAlpha = 1;
  }

  // A new scene starts with no dots left over from the old one.
  clearParticles() {
    this.particles = [];
  }

  timerSet(name, frames) {
    this.timers.set(name, this.frames + Math.max(0, Math.ceil(frames)));
  }

  // Frames left on a timer. A timer that was never set has 0 frames left.
  timerLeft(name) {
    const end = this.timers.get(name);
    return end === undefined ? 0 : Math.max(0, end - this.frames);
  }

  // The checked version of one game function, made once. The checks and the messages are the
  // same as in call(); the VM and the JavaScript backend keep these and call them directly.
  bind(name) {
    const have = this.bound.get(name);
    if (have !== undefined) return have;
    const def = TABLE.get(name);
    let f;
    if (!def) {
      f = () => {
        throw new MgError({ en: `Unknown function "${name}"`, ur: `Function "${name}" pehchana nahi gaya` });
      };
    } else {
      const g = this;
      const fn = def.fn;
      const kinds = def.sig.split('');
      const n = kinds.length;
      const [k0, k1, k2] = kinds;
      if (n === 0) {
        f = () => fn(g);
      } else if (n === 1) {
        f = (a) => {
          if (!okKind(k0, a)) checkArg(name, k0, a, 0);
          return fn(g, a);
        };
      } else if (n === 2) {
        f = (a, b) => {
          if (!okKind(k0, a)) checkArg(name, k0, a, 0);
          if (!okKind(k1, b)) checkArg(name, k1, b, 1);
          return fn(g, a, b);
        };
      } else if (n === 3) {
        f = (a, b, c) => {
          if (!okKind(k0, a)) checkArg(name, k0, a, 0);
          if (!okKind(k1, b)) checkArg(name, k1, b, 1);
          if (!okKind(k2, c)) checkArg(name, k2, c, 2);
          return fn(g, a, b, c);
        };
      } else {
        f = function (a, b, c, d, e, h, i, j) {
          for (let x = 0; x < n; x++) {
            if (!okKind(kinds[x], arguments[x])) checkArg(name, kinds[x], arguments[x], x);
          }
          return fn(g, a, b, c, d, e, h, i, j);
        };
      }
    }
    this.bound.set(name, f);
    return f;
  }

  call(name, args) {
    return this.bind(name)(...args);
  }

  print(line) {
    if (this.onPrint) this.onPrint(line);
  }

  offset() {
    return this.shakeAmount > 0 ? Math.round(Math.sin(this.frames * 2.3) * this.shakeAmount) : 0;
  }

  clear(color) {
    if (!this.ctx) return;
    this.ctx.fillStyle = color;
    this.ctx.fillRect(0, 0, this.width, this.height);
  }

  rect(x, y, w, h, color) {
    if (!this.ctx) return;
    const o = this.offset();
    this.ctx.fillStyle = color;
    this.ctx.fillRect(x + o, y + o, w, h);
  }

  circle(x, y, r, color) {
    if (!this.ctx) return;
    const o = this.offset();
    const c = this.ctx;
    c.fillStyle = color;
    c.beginPath();
    c.arc(x + o, y + o, r, 0, Math.PI * 2);
    c.fill();
  }

  text(s, x, y, color) {
    if (!this.ctx) return;
    const o = this.offset();
    this.ctx.fillStyle = color;
    this.ctx.font = '16px monospace';
    this.ctx.fillText(s, x + o, y + o);
  }

  best() {
    try {
      const v = Number(this.storage ? this.storage.getItem(BEST_KEY) : this.bestMem);
      return Number.isFinite(v) ? v : 0;
    } catch {
      return 0;
    }
  }

  saveBest(n) {
    if (n <= this.best()) return;
    this.bestMem = n;
    try {
      if (this.storage) this.storage.setItem(BEST_KEY, String(n));
    } catch {
      // Saving is optional: the game keeps working without storage.
    }
  }

  // Turns all sound off or on. Only the sound changes; the game runs the same either way.
  setMuted(flag) {
    this.muted = Boolean(flag);
  }

  beep(freq, ms) {
    // Sound is optional: with no audio support this does nothing.
    if (this.muted) return;
    try {
      const Ctor = this.audioCtor || (typeof AudioContext !== 'undefined' ? AudioContext : null);
      if (!Ctor) return;
      this.audio = this.audio || new Ctor();
      const osc = this.audio.createOscillator();
      const gain = this.audio.createGain();
      osc.frequency.value = freq;
      osc.connect(gain);
      gain.connect(this.audio.destination);
      osc.start();
      osc.stop(this.audio.currentTime + ms / 1000);
    } catch {
      // ignored on purpose
    }
  }

  // A named sound effect (see sounds.js). The name is checked even with no sound support.
  sound(name) {
    if (!Object.prototype.hasOwnProperty.call(SOUNDS, name)) {
      throw new MgError({ en: `There is no sound named "${name}". Try one of: ${soundNames().join(', ')}`, ur: `"${name}" naam ki koi awaaz nahi hai. In mein se ek try karein: ${soundNames().join(', ')}` });
    }
    if (this.muted) return;
    try {
      const Ctor = this.audioCtor || (typeof AudioContext !== 'undefined' ? AudioContext : null);
      if (!Ctor) return;
      this.audio = this.audio || new Ctor();
      playTones(this.audio, SOUNDS[name]);
    } catch {
      // Sound is optional: if the browser refuses, the game stays quiet and keeps running.
    }
  }

  shake(amount) {
    if (this.reducedMotion) return;
    this.shakeAmount = Math.max(this.shakeAmount, Math.min(amount, 12));
  }

  start() {
    this.vm.runMain();
    this.vm.event('start', null);
  }

  press(name) {
    if (!this.keys.has(name)) this.pendingKeys.push(name);
    this.keys.add(name);
  }

  release(name) {
    this.keys.delete(name);
  }

  // Lets go of every key and of the pointer. The page calls this when focus is lost, so a key
  // or finger that was down at that moment cannot stay stuck down.
  releaseAll() {
    this.keys.clear();
    this.pointer = { ...this.pointer, down: false };
  }

  setPointer(x, y, down) {
    const was = this.pointer.down;
    this.pointer = { x, y, down };
    if (down && !was) this.pendingTouches++;
  }

  // One fixed step. Input that arrived since the last step is handled first.
  tick() {
    // A quick tap (press and release between two steps) still counts as held for one step.
    const pending = this.pendingKeys;
    let held;
    if (pending.length === 0) {
      held = this.keys;
    } else {
      held = new Set(this.keys);
      for (const k of pending) held.add(k);
    }
    this.frameKeys = held;
    const touches = this.pendingTouches;
    // The input is only copied into a record when a recording is running.
    const entry = this.recording
      ? { keys: pending, touches, held: [...held], pointer: { ...this.pointer } }
      : { keys: pending, touches };
    if (pending.length !== 0 || this.recording) this.pendingKeys = [];
    this.pendingTouches = 0;
    if (this.recording) this.recording.push(entry);
    this.advance(entry);
  }

  advance(entry) {
    this.stepParticles();
    for (const k of entry.keys) this.vm.event('key', k);
    for (let i = 0; i < entry.touches; i++) this.vm.event('touch', null);
    this.vm.event('frame', null);
    this.frames++;
    this.shakeAmount *= 0.85;
    if (this.shakeAmount < 0.5) this.shakeAmount = 0;
    this.drawParticles();
  }

  record() {
    this.recording = [];
    return this.recording;
  }

  replay(log) {
    for (const entry of log) {
      this.frameKeys = new Set(entry.held);
      this.pointer = { ...entry.pointer };
      this.advance(entry);
    }
  }
}

// Browser loop: runs fixed steps against the screen clock. Returns a stop function.
// While isPaused() is true no steps run, and the time that passes is not counted, so the
// game carries on from the same frame when it is resumed.
// onAdBreak(done) runs when the game called adBreak(). The steps stop until done() is called
// (at once if the page has nothing to show), and the time in between is not counted.
export function startLoop(game, { onError = () => {}, isPaused = () => false, onAdBreak = null } = {}) {
  let last = null;
  let acc = 0;
  let id = null;
  let running = true;
  let adHold = false;
  const frame = (now) => {
    if (!running) return;
    if (last === null) last = now;
    if (isPaused() || adHold) {
      last = now;
      acc = 0;
      id = requestAnimationFrame(frame);
      return;
    }
    acc += Math.min(250, now - last);
    last = now;
    try {
      // When the phone is slow, several steps are owed in one frame. Only the last one is drawn:
      // the earlier ones are never seen, and drawing them is what makes a slow phone slower still.
      const realCtx = game.ctx;
      try {
        while (acc >= STEP_MS) {
          acc -= STEP_MS;
          game.ctx = acc >= STEP_MS ? null : realCtx;
          game.tick();
        }
      } finally {
        game.ctx = realCtx;
      }
    } catch (err) {
      running = false;
      onError(err);
      return;
    }
    if (game.adRequested) {
      game.adRequested = false;
      if (onAdBreak) {
        adHold = true;
        try {
          onAdBreak(() => { adHold = false; });
        } catch {
          adHold = false;
        }
      }
    }
    id = requestAnimationFrame(frame);
  };
  id = requestAnimationFrame(frame);
  return () => {
    running = false;
    if (id !== null) cancelAnimationFrame(id);
  };
}
