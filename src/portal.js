// Browser helpers for the single-file page, used when a game is put on a web portal:
//  - safeStorage: saved settings and best score. Uses localStorage when the browser allows it,
//    and keeps values in memory when it does not (blocked storage in an iframe, full storage).
//  - createHooks: the portal hook layer. It calls the page's own functions (window.MirzaHooks)
//    for gameplay start and stop, game over, and ad breaks. With nothing set, every hook does
//    nothing. A hook that throws never stops the game.
//  - createAudioGate: sound starts only after the first tap, click or key press on the page.
//  - watchFocus: tells the page when the tab or the frame is left, so the game can pause.
// This file has no imports, so the page can include it as it is (see bundle.js).

// Keys the page takes over: the game keys, plus keys that would scroll or jump the page.
export const GAME_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter', 'Space'];
export const PAGE_KEYS = ['PageUp', 'PageDown', 'Home', 'End'];

// How long an ad break may hold the game if the page never says it is done (milliseconds).
export const AD_MAX_MS = 60000;

// Names the hook object may have. Anything else is ignored.
export const HOOK_NAMES = ['gameplayStart', 'gameplayStop', 'gameOver', 'adBreak'];

// Storage kept in this page only. Lasts until the page is closed.
export function memoryStorage() {
  const data = new Map();
  return {
    kind: 'memory',
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => { data.set(k, String(v)); },
    removeItem: (k) => { data.delete(k); },
  };
}

// The browser's localStorage when it works. If reading or writing fails (or the browser blocks
// storage), values go to memory instead, and the game keeps running with the same API.
export function safeStorage(win) {
  const mem = new Map();
  let ls = null;
  try {
    const real = win ? win.localStorage : null;
    if (real) {
      real.setItem('__mirza_probe__', '1');
      real.removeItem('__mirza_probe__');
      ls = real;
    }
  } catch {
    ls = null;
  }
  if (!ls) return memoryStorage();
  return {
    kind: 'local',
    getItem(k) {
      if (mem.has(k)) return mem.get(k);
      try {
        return ls.getItem(k);
      } catch {
        return null;
      }
    },
    setItem(k, v) {
      try {
        ls.setItem(k, String(v));
        mem.delete(k);
      } catch {
        mem.set(k, String(v));
      }
    },
    removeItem(k) {
      mem.delete(k);
      try {
        ls.removeItem(k);
      } catch {
        // nothing else to clear
      }
    },
  };
}

// source: the object the page's hook block sets (window.MirzaHooks), or null.
// schedule(fn, ms) is used for the ad-break timeout; it defaults to setTimeout.
export function createHooks(source, schedule = (fn, ms) => setTimeout(fn, ms)) {
  const fnOf = (name) => (source && HOOK_NAMES.includes(name) && typeof source[name] === 'function' ? source[name] : null);
  const call = (name, ...args) => {
    const f = fnOf(name);
    if (!f) return;
    try {
      f.apply(source, args);
    } catch {
      // A broken portal hook must not stop the game. The game simply goes on.
    }
  };
  return {
    gameplayStart: () => call('gameplayStart'),
    gameplayStop: () => call('gameplayStop'),
    gameOver: (score) => call('gameOver', score),
    // done() ends the break. It is called by the page's hook when the ad is over, skipped or
    // failed. If the page never calls it, the game goes on after AD_MAX_MS.
    adBreak(done) {
      const f = fnOf('adBreak');
      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        done();
      };
      if (!f) {
        finish();
        return;
      }
      schedule(finish, AD_MAX_MS);
      try {
        f.call(source, finish);
      } catch {
        finish();
      }
    },
  };
}

// Audio waits for the first user gesture. The game sees a constructor: until unlock() is called,
// making a context throws, and the game's sound calls then stay quiet (they already catch errors).
export function createAudioGate(Ctor) {
  let unlocked = false;
  let made = null;
  function GatedAudio() {
    if (!unlocked || typeof Ctor !== 'function') throw new Error('audio waits for a tap');
    if (!made) made = new Ctor();
    return made;
  }
  return {
    Ctor: GatedAudio,
    get unlocked() {
      return unlocked;
    },
    // Call this inside the user's tap or key press. Browsers only allow audio to start then.
    unlock() {
      if (unlocked) return;
      unlocked = true;
      try {
        if (!made && typeof Ctor === 'function') made = new Ctor();
        if (made && typeof made.resume === 'function') made.resume();
      } catch {
        // the browser may refuse; sound then stays quiet
      }
    },
  };
}

// Calls onAway() when the page is hidden or loses focus, and onBack() when it is shown again.
// win and doc are the window and document (or stand-ins). Returns { stop() }.
export function watchFocus(win, doc, { onAway, onBack }) {
  let away = false;
  const leave = () => {
    if (away) return;
    away = true;
    onAway();
  };
  const back = () => {
    if (!away || (doc && doc.hidden)) return;
    away = false;
    onBack();
  };
  const onVisibility = () => (doc && doc.hidden ? leave() : back());
  win.addEventListener('blur', leave);
  win.addEventListener('focus', back);
  if (doc) doc.addEventListener('visibilitychange', onVisibility);
  return {
    stop() {
      if (win.removeEventListener) {
        win.removeEventListener('blur', leave);
        win.removeEventListener('focus', back);
      }
      if (doc && doc.removeEventListener) doc.removeEventListener('visibilitychange', onVisibility);
    },
  };
}

// Text for the error screen. A Mirza error has its own friendly text (with the line); any other
// error gets a plain sentence, so no internal error text reaches the player.
export function errorScreenText(err) {
  if (err && typeof err.format === 'function') return err.format();
  return 'The game stopped because something went wrong. Reload the page to play again.\nGame ruk gaya. Page reload karke phir se khelein.';
}
