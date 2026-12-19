// The Telegram hub page (telegram/index.html): lists every game, has no outside links except the
// optional Telegram script, is phone-sized, and its script works with and without Telegram.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { test, assert } from './harness.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const HUB = join(ROOT, 'telegram', 'index.html');
const TELEGRAM_SCRIPT = 'https://telegram.org/js/telegram-web-app.js';

const html = readFileSync(HUB, 'utf8');
const exportFiles = readdirSync(join(ROOT, 'exports')).filter((f) => f.endsWith('.html')).sort();
// Only the page's own script is an inline <script>; the Telegram one has a src attribute.
const pageScript = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
const body = html.slice(html.indexOf('<body'), html.indexOf('<script'));

test('hub: every page in exports/ is listed, and every listed link points at a real file', () => {
  assert.ok(exportFiles.length >= 6, 'the six game pages are in exports/');
  for (const file of exportFiles) {
    assert.ok(html.includes(`href="../exports/${file}"`), `hub links to ${file}`);
  }
  const links = [...html.matchAll(/href="\.\.\/exports\/([^"]+)"/g)].map((m) => m[1]);
  assert.equal(links.length, exportFiles.length, 'one link per game, no extra ones');
  for (const file of links) {
    assert.ok(existsSync(join(ROOT, 'exports', file)), `${file} exists`);
  }
});

test('hub: no outside links except the optional Telegram script', () => {
  const urls = [...html.matchAll(/https?:\/\/[^\s"'<>)]+/g)].map((m) => m[0]);
  assert.deepEqual([...new Set(urls)], [TELEGRAM_SCRIPT], 'only the telegram-web-app.js address');
  assert.equal(/(src|href)="\/\//.test(html), false, 'no protocol-relative links');
  assert.equal(/<link\s/.test(html), false, 'no external stylesheet');
  assert.equal(html.split('<script src=').length - 1, 1, 'exactly one external script');
  assert.ok(html.includes(`<script src="${TELEGRAM_SCRIPT}">`), 'the external script is the Telegram one');
});

test('hub: phone-first, with a viewport meta and vw/vh sizing', () => {
  assert.ok(/<meta name="viewport" content="[^"]*width=device-width/.test(html), 'viewport meta with device width');
  assert.ok(/\d+(\.\d+)?vw\b/.test(html), 'uses vw sizes');
  assert.ok(/\d+(\.\d+)?vh\b/.test(html), 'uses vh sizes');
  assert.ok(/min-height:\s*max\(64px/.test(html), 'tap targets have a minimum height');
});

test('hub: visible text has no exclamation marks and no emoji', () => {
  assert.equal(body.includes('!'), false, 'no exclamation mark in the page text');
  assert.equal(/\p{Extended_Pictographic}/u.test(html), false, 'no emoji anywhere in the page');
});

test('hub: the page script parses and reads Telegram only if it is there', () => {
  assert.equal(pageScript.length, 1, 'one inline page script');
  assert.doesNotThrow(() => new vm.Script(pageScript[0]));
  assert.ok(pageScript[0].includes('window.Telegram'), 'Telegram is read from window, not required');
  for (const call of ["'ready'", "'expand'", "'disableVerticalSwipes'", "'onClick'", "'themeChanged'"]) {
    assert.ok(pageScript[0].includes(call), `the page uses ${call}`);
  }
});

// A tiny stand-in for the page's elements, so the click and back flow runs without a browser.
function fakeElement(id) {
  const listeners = {};
  return {
    id,
    hidden: false,
    src: '',
    textContent: '',
    attrs: {},
    style: { values: {}, setProperty(k, v) { this.values[k] = v; } },
    addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
    fire(type) { for (const fn of listeners[type] || []) fn.call(this, { preventDefault() {} }); },
    getAttribute(name) { return this.attrs[name] ?? null; },
  };
}

// A fake Telegram WebApp. Every call is recorded. With broken: true each call throws, like an old client.
function fakeWebApp({ backButton = true, themeParams, broken = false } = {}) {
  const calls = [];
  const rec = (name) => () => {
    calls.push(name);
    if (broken) throw new Error('not in this Telegram version');
  };
  const app = {
    themeParams,
    ready: rec('ready'),
    expand: rec('expand'),
    disableVerticalSwipes: rec('disableVerticalSwipes'),
    onEvent: (name) => { calls.push(`onEvent:${name}`); if (broken) throw new Error('no events'); },
  };
  if (backButton) {
    app.BackButton = {
      show: rec('BackButton.show'),
      hide: rec('BackButton.hide'),
      onClick(fn) { calls.push('BackButton.onClick'); this.handler = fn; if (broken) throw new Error('no back button'); },
    };
  }
  return { app, calls };
}

// Runs the page script with a fake document. Returns the elements and the anchors for the six games.
function runPage(webApp) {
  const els = {
    list: fakeElement('list'),
    play: fakeElement('play'),
    frame: fakeElement('frame'),
    gtitle: fakeElement('gtitle'),
    back: fakeElement('back'),
  };
  const root = fakeElement('root');
  const anchors = exportFiles.map((file) => {
    const a = fakeElement(file);
    a.href = `https://example.test/exports/${file}`;
    a.attrs = { 'data-title': file.replace('.html', '') };
    return a;
  });
  const document = {
    documentElement: root,
    getElementById(id) { return els[id] || null; },
    querySelectorAll(sel) { return sel === 'a.game' ? anchors : []; },
  };
  const window = { scrollTo() {}, Telegram: webApp ? { WebApp: webApp } : undefined };
  vm.runInNewContext(pageScript[0], { window, document });
  return { els, anchors, root };
}

test('hub script: outside Telegram, a game opens in the frame and Wapas goes back', () => {
  const { els, anchors } = runPage(null);
  anchors[0].fire('click');
  assert.equal(els.frame.src, anchors[0].href, 'the game page is in the frame');
  assert.equal(els.play.hidden, false, 'the game view shows');
  assert.equal(els.list.hidden, true, 'the list hides');
  assert.equal(els.gtitle.textContent, anchors[0].attrs['data-title'], 'the game title shows');
  els.back.fire('click');
  assert.equal(els.frame.src, 'about:blank', 'the game is stopped');
  assert.equal(els.play.hidden, true);
  assert.equal(els.list.hidden, false);
});

test('hub script: inside Telegram it calls ready, expand, disableVerticalSwipes and drives the BackButton', () => {
  const { app, calls } = fakeWebApp({ themeParams: { bg_color: '#101010' } });
  const { els, anchors } = runPage(app);
  assert.ok(calls.includes('ready'), 'ready');
  assert.ok(calls.includes('expand'), 'expand');
  assert.ok(calls.includes('disableVerticalSwipes'), 'disableVerticalSwipes');
  assert.ok(calls.includes('BackButton.onClick'), 'the back button handler is set');
  anchors[1].fire('click');
  assert.ok(calls.includes('BackButton.show'), 'the back button shows on a game');
  assert.equal(els.frame.src, anchors[1].href);
  app.BackButton.handler();
  assert.ok(calls.includes('BackButton.hide'), 'the back button hides on the list');
  assert.equal(els.list.hidden, false);
  assert.equal(els.frame.src, 'about:blank');
});

test('hub script: theme colours are used only when they are plain #rrggbb values', () => {
  const { app } = fakeWebApp({ themeParams: { bg_color: '#101010', secondary_bg_color: '#202020', button_color: 'red', text_color: 'rgb(1,2,3)' } });
  const { root } = runPage(app);
  assert.equal(root.style.values['--bg'], '#101010');
  assert.equal(root.style.values['--card'], '#202020');
  assert.equal(root.style.values['--btn'], undefined, 'a colour name is ignored');
  assert.equal(root.style.values['--text'], undefined, 'an rgb() value is ignored');
});

test('hub script: an old Telegram client whose calls all throw does not break the page', () => {
  const { app } = fakeWebApp({ broken: true });
  assert.doesNotThrow(() => {
    const { els, anchors } = runPage(app);
    anchors[0].fire('click');
    assert.equal(els.play.hidden, false, 'the game still opens');
    els.back.fire('click');
    assert.equal(els.list.hidden, false, 'Wapas still works');
  });
});
