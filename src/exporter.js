// Builds ONE self-contained HTML page for a Mirza game: the game code is compiled to JavaScript
// (jsbackend.js), the runtime modules are inlined (bundle.js), and the page has a canvas, touch
// buttons, pause, sound on or off, and the keyboard. Nothing is loaded from the internet.

import { compileToJs } from './jsbackend.js';
import { bundleModules } from './bundle.js';

// The source files the page needs, relative to src/ or web/ (see bin/export.js for where they are read).
export const RUNTIME_FILES = ['errors.js', 'ops.js', 'sprites.js', 'sounds.js', 'game.js', 'jsload.js', 'controls.js'];

const escapeForScript = (text) => text.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');

// A JS string literal that is safe inside a <script> element.
const literal = (value) => JSON.stringify(value).replace(/</g, '\\u003c');

const HEAD_CSS = `
  body { font-family: system-ui, sans-serif; background: #0b1220; color: #e5e7eb; margin: 0; padding: 12px; }
  h1 { font-size: 20px; margin: 4px 0 10px; }
  canvas { background: #0f172a; border: 1px solid #374151; touch-action: none; max-width: 100%; height: auto; display: block; }
  button { font-size: 16px; padding: 8px 12px; margin: 0 6px 6px 0; min-width: 44px; min-height: 44px; touch-action: none; user-select: none; -webkit-user-select: none; }
  #status { color: #fde047; font: 14px monospace; min-height: 18px; margin-top: 6px; }
  #msg { white-space: pre-wrap; font: 13px monospace; min-height: 40px; margin-top: 8px; color: #fca5a5; }
  #out { white-space: pre-wrap; font: 13px monospace; color: #a7f3d0; }
`;

// The page's own code. It only uses the bundled names and the DOM; it has no outside references.
const GLUE = `
  const { O, getField, setField } = M_ops_js;
  const { MgError } = M_errors_js;
  const { Game, startLoop } = M_game_js;
  const { mountControls, readFlag, writeFlag, PREF_MUTED } = M_controls_js;
  const { loadJs } = M_jsload_js;

  const KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter', 'Space'];
  const canvas = document.getElementById('screen');
  const ctx = canvas.getContext('2d');
  const msg = document.getElementById('msg');
  const out = document.getElementById('out');
  const status = document.getElementById('status');
  let storage = null;
  try { storage = window.localStorage; } catch (e) { storage = null; }
  let muted = readFlag(storage, PREF_MUTED);
  let paused = false;
  let game = null;
  let stopLoop = null;

  const showError = (err) => {
    msg.textContent = err && err.format ? err.format() : 'Kuch galat ho gaya.';
  };
  // Every input (keyboard or touch button) goes through these. While paused, input is ignored.
  const press = (name) => { if (game && !paused) game.press(name); };
  const release = (name) => { if (game) game.release(name); };

  const controls = mountControls(document, document.getElementById('pad'), {
    press,
    release,
    togglePause() {
      if (!game) return;
      paused = !paused;
      controls.setPaused(paused);
      status.textContent = paused ? 'Ruka hua hai (paused). Resume dabayein.' : '';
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
        audioCtor: window.AudioContext || window.webkitAudioContext || null,
        onPrint: (line) => { out.textContent += line + '\\n'; },
      });
      game.attach(loadJs(PROGRAM, { O, getField, setField, MgError }, game));
      game.start();
      paused = false;
      controls.setPaused(false);
      stopLoop = startLoop(game, { isPaused: () => paused, onError: showError });
    } catch (err) {
      showError(err);
    }
  }

  window.addEventListener('keydown', (e) => {
    const name = e.key === ' ' ? 'Space' : e.key;
    if (KEYS.includes(name)) { e.preventDefault(); press(name); }
  });
  window.addEventListener('keyup', (e) => {
    const name = e.key === ' ' ? 'Space' : e.key;
    if (KEYS.includes(name)) release(name);
  });
  const pointer = (e, down) => {
    if (!game) return;
    const r = canvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) * canvas.width) / r.width;
    const y = ((e.clientY - r.top) * canvas.height) / r.height;
    game.setPointer(x, y, down);
  };
  canvas.addEventListener('pointerdown', (e) => pointer(e, true));
  canvas.addEventListener('pointermove', (e) => pointer(e, e.buttons === 1));
  canvas.addEventListener('pointerup', (e) => pointer(e, false));

  start();
`;

// Returns the HTML text. src is the Mirza source, dialect 'en' or 'ur', title is shown on the page,
// moduleFiles maps each name in RUNTIME_FILES to its source text.
export function buildSingleFile({ src, dialect = 'en', title = 'Mirza game', moduleFiles }) {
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
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${safeTitle}</title>
<style>${HEAD_CSS}</style>
</head>
<body>
<h1>${safeTitle}</h1>
<canvas id="screen" width="320" height="400"></canvas>
<div id="pad"></div>
<div id="status"></div>
<div id="msg"></div>
<div id="out"></div>
<script>
${escapeForScript(script)}
</script>
</body>
</html>
`;
}
