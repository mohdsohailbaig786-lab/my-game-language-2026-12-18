// Builds ONE self-contained HTML page for a Mirza game: the game code is compiled to JavaScript
// (jsbackend.js), the runtime modules are inlined (bundle.js), and the page has a canvas, touch
// buttons, pause, sound on or off, and the keyboard. Nothing is loaded from the internet.

import { compileToJs } from './jsbackend.js';
import { bundleModules } from './bundle.js';

// The source files the page needs, relative to src/ or web/ (see bin/export.js for where they are read).
export const RUNTIME_FILES = ['errors.js', 'ops.js', 'sprites.js', 'sounds.js', 'portal.js', 'game.js', 'jsload.js', 'controls.js'];

// Portal targets. The page is the same for all of them; the profile only records the target in a
// meta tag (portal-check reads it) and the hook comment says what the site may still need from you.
export const PORTALS = {
  generic: 'a plain page, for your own site or a file share',
  itch: 'itch.io HTML5 upload (zip with index.html at the top)',
  crazygames: 'CrazyGames (needs the site SDK added by you in the hook block; not bundled)',
};

const escapeForScript = (text) => text.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');

// A JS string literal that is safe inside a <script> element.
const literal = (value) => JSON.stringify(value).replace(/</g, '\\u003c');

const HEAD_CSS = `
  html, body { margin: 0; height: 100%; overflow: hidden; overscroll-behavior: none; background: #0b1220; color: #e5e7eb; font-family: system-ui, sans-serif; touch-action: manipulation; }
  body { padding: 8px; box-sizing: border-box; }
  h1 { font-size: 18px; margin: 2px 0 8px; }
  canvas#screen { display: block; margin: 0 auto; width: min(96vw, 49vh); height: auto; aspect-ratio: 320 / 400; background: #0f172a; border: 1px solid #374151; touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
  #pad { display: flex; flex-wrap: wrap; justify-content: center; gap: 1.6vw; margin-top: 1.6vh; }
  #pad button { font-size: clamp(14px, 3.6vw, 26px); color: #f9fafb; background: #1f2937; border: 2px solid #6b7280; border-radius: 14px; margin: 0; padding: 0; width: min(18vw, 120px); height: min(14vw, 80px); order: 4; touch-action: none; user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent; }
  #pad button:active { background: #374151; border-color: #fde047; }
  #pad button[data-key="ArrowLeft"], #pad button[data-key="ArrowRight"], #pad button[data-key="Space"] { width: min(30vw, 200px); height: min(20vw, 130px); font-size: clamp(18px, 5vw, 34px); background: #14532d; }
  #pad button[data-key="ArrowLeft"] { order: 1; }
  #pad button[data-key="ArrowRight"] { order: 2; }
  #pad button[data-key="Space"] { order: 3; background: #7c2d12; }
  #status { color: #fde047; font: 14px monospace; min-height: 18px; margin-top: 6px; }
  #msg { white-space: pre-wrap; font: 13px monospace; min-height: 20px; margin-top: 8px; color: #fca5a5; }
  #out { white-space: pre-wrap; font: 13px monospace; color: #a7f3d0; max-height: 80px; overflow: auto; }
  #boot { color: #93c5fd; font: 14px monospace; margin-top: 12px; }
  noscript p { color: #fca5a5; }
`;

// The page's own code. It only uses the bundled names and the DOM; it has no outside references.
const GLUE = `
  const { O, getField, setField } = M_ops_js;
  const { MgError } = M_errors_js;
  const { Game, startLoop } = M_game_js;
  const { mountControls, readFlag, writeFlag, PREF_MUTED, canvasPoint, PointerTracker } = M_controls_js;
  const { loadJs } = M_jsload_js;
  const { safeStorage, createHooks, createAudioGate, watchFocus, errorScreenText, GAME_KEYS, PAGE_KEYS } = M_portal_js;

  const canvas = document.getElementById('screen');
  const ctx = canvas.getContext('2d');
  const msg = document.getElementById('msg');
  const out = document.getElementById('out');
  const status = document.getElementById('status');
  const boot = document.getElementById('boot');
  const storage = safeStorage(window);
  const hooks = createHooks(window.MirzaHooks || null);
  const audio = createAudioGate(window.AudioContext || window.webkitAudioContext || null);
  let muted = readFlag(storage, PREF_MUTED);
  let pausedBy = null; // null, 'player' (pause button) or 'focus' (tab or frame left)
  let game = null;
  let stopLoop = null;

  const isPaused = () => pausedBy !== null;
  const showError = (err) => {
    msg.textContent = errorScreenText(err);
    if (boot) boot.remove();
    if (stopLoop) { stopLoop(); stopLoop = null; }
    if (game) hooks.gameplayStop();
  };
  // Every input (keyboard or touch button) goes through these. While paused, input is ignored.
  const press = (name) => { if (game && !isPaused()) game.press(name); };
  const release = (name) => { if (game) game.release(name); };

  const setPause = (by) => {
    pausedBy = by;
    controls.setPaused(by !== null);
    if (by === null) { hooks.gameplayStart(); status.textContent = ''; }
    else { hooks.gameplayStop(); status.textContent = by === 'focus' ? 'Page se bahar gaye, game ruk gaya. Wapas aane par resume hoga.' : 'Ruka hua hai (paused). Resume dabayein.'; }
  };

  const controls = mountControls(document, document.getElementById('pad'), {
    press,
    release,
    togglePause() {
      if (!game) return;
      setPause(isPaused() ? null : 'player');
    },
    toggleMute() {
      muted = !muted;
      writeFlag(storage, PREF_MUTED, muted);
      if (game) game.setMuted(muted);
      controls.setMuted(muted);
    },
  });
  controls.setMuted(muted);

  function start() {
    try {
      game = new Game({
        ctx,
        storage,
        muted,
        hooks,
        audioCtor: audio.Ctor,
        onPrint: (line) => { out.textContent += line + '\\n'; },
      });
      game.attach(loadJs(PROGRAM, { O, getField, setField, MgError }, game));
      game.start();
      pausedBy = null;
      controls.setPaused(false);
      hooks.gameplayStart();
      stopLoop = startLoop(game, { isPaused, onError: showError });
    } catch (err) {
      showError(err);
      return;
    }
    if (boot) boot.remove();
  }

  // Browsers allow sound only after a tap or key press, so the first one opens the audio gate.
  const unlockAudio = () => audio.unlock();
  for (const type of ['pointerdown', 'touchend', 'keydown']) {
    window.addEventListener(type, unlockAudio, { capture: true, passive: true });
  }

  // Keys: game keys go to the game; page keys (arrows, space, paging) never scroll the page.
  const keyName = (e) => (e.key === ' ' ? 'Space' : e.key);
  window.addEventListener('keydown', (e) => {
    const name = keyName(e);
    if (GAME_KEYS.includes(name) || PAGE_KEYS.includes(name)) e.preventDefault();
    if (GAME_KEYS.includes(name)) press(name);
  });
  window.addEventListener('keyup', (e) => {
    const name = keyName(e);
    if (GAME_KEYS.includes(name)) release(name);
  });
  window.addEventListener('wheel', (e) => e.preventDefault(), { passive: false });
  document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
  document.addEventListener('contextmenu', (e) => e.preventDefault());

  // One finger (or the mouse) drives the aim and the fire. A second finger on the picture is ignored.
  const tracker = new PointerTracker();
  // Where the event is on the picture, in picture pixels (the canvas border is left out).
  const pointAt = (e) => {
    const r = canvas.getBoundingClientRect();
    return canvasPoint(e.clientX, e.clientY, {
      left: r.left, top: r.top, width: r.width, height: r.height,
      borderLeft: canvas.clientLeft, borderTop: canvas.clientTop,
      clientWidth: canvas.clientWidth, clientHeight: canvas.clientHeight,
    }, { width: canvas.width, height: canvas.height });
  };
  // While paused, the game gets no press from the picture.
  const sendPointer = (down) => { if (game) game.setPointer(tracker.x, tracker.y, down && !isPaused()); };
  canvas.addEventListener('pointerdown', (e) => {
    if (!game) return;
    const p = pointAt(e);
    if (!tracker.start(e.pointerId, p.x, p.y)) return;
    // Keep the finger on the picture even if it slides off, so the release is never missed.
    if (typeof canvas.setPointerCapture === 'function') {
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* refused: the drag still works */ }
    }
    // A tap on the picture resumes a game that was paused only because the page was left.
    if (pausedBy === 'focus') setPause(null);
    sendPointer(true);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!game) return;
    const p = pointAt(e);
    if (tracker.move(e.pointerId, p.x, p.y)) sendPointer(true);
  });
  const endPointer = (e) => {
    if (!game || !tracker.end(e.pointerId)) return;
    game.setPointer(tracker.x, tracker.y, false);
  };
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('lostpointercapture', endPointer);

  // Leaving the tab or the frame pauses the game and lets go of every key and finger, so nothing
  // stays stuck. Coming back resumes it, but only if the game was paused by leaving (a pause the
  // player chose stays until they resume). A tap on the picture also resumes (see pointerdown).
  watchFocus(window, document, {
    onAway() {
      if (!game) return;
      game.releaseAll();
      tracker.reset();
      if (pausedBy === null) setPause('focus');
    },
    onBack() { if (pausedBy === 'focus') setPause(null); },
  });

  start();
`;

// Returns the HTML text. src is the Mirza source, dialect 'en' or 'ur', title is shown on the page,
// moduleFiles maps each name in RUNTIME_FILES to its source text, portal is a key of PORTALS.
export function buildSingleFile({ src, dialect = 'en', title = 'Mirza game', moduleFiles, portal = 'generic' }) {
  if (!Object.prototype.hasOwnProperty.call(PORTALS, portal)) throw new Error(`export: unknown portal ${portal}`);
  for (const name of RUNTIME_FILES) {
    if (moduleFiles[name] === undefined) throw new Error(`export: missing runtime file ${name}`);
  }
  const program = compileToJs(src, { dialect });
  const runtime = bundleModules(Object.fromEntries(RUNTIME_FILES.map((n) => [n, moduleFiles[n]])));
  const script = [
    '(function () {',
    '"use strict";',
    runtime,
    `const PROGRAM = ${literal(program)};`,
    GLUE,
    '})();',
  ].join('\n');
  const safeTitle = String(title).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  return `<!doctype html>
<html lang="${dialect === 'ur' ? 'ur' : 'en'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="mirza-portal" content="${portal}">
<title>${safeTitle}</title>
<style>${HEAD_CSS}</style>
</head>
<body>
<h1>${safeTitle}</h1>
<noscript><p>Is game ko chalane ke liye JavaScript on karein. / Turn on JavaScript to play this game.</p></noscript>
<div id="boot">Game load ho raha hai. Agar yeh message na hate, page reload karein.</div>
<canvas id="screen" width="320" height="400"></canvas>
<div id="pad"></div>
<div id="status"></div>
<div id="msg"></div>
<div id="out"></div>
<script id="portal-hooks">
// Portal hook layer. Nothing here is required, and no portal SDK is included in this file.
// If your portal needs its SDK, add the SDK tag yourself and call its functions from these hooks.
// With nothing set, the game behaves exactly the same.
window.MirzaHooks = {
  // gameplayStart() {},
  // gameplayStop() {},
  // gameOver(score) {},
  // adBreak(done) { /* show the ad, then call done() when it ends or is skipped */ },
};
</script>
<script>
${escapeForScript(script)}
</script>
</body>
</html>
`;
}
