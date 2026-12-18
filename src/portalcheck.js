// Checks an exported Mirza page (or a zip of one) against the things portal sites ask for, and
// against this project's own rules. Each check gives PASS, WARN or FAIL with a plain sentence.
// Limits come from the sites' public pages where they exist (see docs/PORTALS.md). Where a limit is
// this project's own choice, the line says so. Nothing here uploads or contacts any site.
import { readZip } from './zip.js';

export const LIMITS = {
  ownSizeWarnBytes: 8 * 1024 * 1024, // our own target for quick loading (not a site rule)
  crazygamesInitialBytes: 50 * 1024 * 1024, // CrazyGames requirements page: initial download
  zipEntriesMax: 1000, // itch.io HTML5 docs: files after extraction
  zipPathMax: 240, // itch.io HTML5 docs: path length
  zipExtractedMax: 500 * 1024 * 1024, // itch.io HTML5 docs: total after extraction
  zipSingleFileMax: 200 * 1024 * 1024, // itch.io HTML5 docs: one file
};

const line = (level, text) => ({ level, text });

// Checks the HTML text of one page. Returns [{ level, text }].
export function checkHtml(html, { size = Buffer.byteLength(html, 'utf8'), portal = null, zipped = false } = {}) {
  const out = [];
  const has = (re) => re.test(html);
  const check = (ok, passText, failText, level = 'FAIL') => out.push(ok ? line('PASS', passText) : line(level, failText));

  if (size > LIMITS.crazygamesInitialBytes) out.push(line('FAIL', `size is ${kb(size)}; the CrazyGames initial limit is 50 MB`));
  else if (size > LIMITS.ownSizeWarnBytes) out.push(line('WARN', `size is ${kb(size)}; over this project's own 8 MB target for quick loading (not a site rule)`));
  else out.push(line('PASS', `size is ${kb(size)}; under this project's own 8 MB target (not a site rule)`));

  const urls = html.match(/https?:\/\//gi) || [];
  check(urls.length === 0, 'no internet addresses in the page', `found ${urls.length} internet address(es); the page must not load anything from outside`);
  check(!has(/<script[^>]*\bsrc\s*=/i) && !has(/<link\b/i), 'no outside scripts or stylesheets are linked', 'the page links an outside script or stylesheet');
  check(has(/<!doctype html>/i), 'starts with an HTML doctype', 'no HTML doctype at the top');
  check(has(/<title>[^<]+<\/title>/i), 'has a page title', 'no page title');
  check(has(/<meta\s+name="viewport"/i), 'has a viewport tag for phones', 'no viewport tag, so phones may show a small page');
  check(has(/<canvas id="screen"/), 'has the game canvas', 'no game canvas (id "screen")');
  check(has(/aspect-ratio:\s*320\s*\/\s*400/) && has(/canvas#screen\s*\{[^}]*min\(/), 'canvas is responsive and keeps its shape', 'canvas is not responsive (needs aspect-ratio and min() sizing)');
  check(has(/overflow:\s*hidden/), 'the page does not scroll', 'the page can scroll; set overflow hidden on the page');
  check(has(/addEventListener\('keydown'/) && has(/GAME_KEYS|'ArrowDown'/), 'keyboard controls are handled', 'no keyboard handling found');
  check(has(/PAGE_KEYS|'PageDown'/) && has(/e\.preventDefault\(\)/), 'arrow and space keys do not scroll the page', 'arrow or space keys may scroll the page');
  check(has(/'wheel'/) && has(/'touchmove'/), 'mouse wheel and touch drag do not scroll the page', 'wheel or touch drag can scroll the page');
  check(has(/'contextmenu'/), 'right-click menu is switched off', 'right-click menu is not switched off');
  check(has(/'pointerdown'/), 'touch and mouse taps are handled', 'no pointer or touch handling found');
  check(has(/'blur'/) && has(/'visibilitychange'/), 'game pauses when the page loses focus', 'game does not pause when the page loses focus');
  check(has(/unlockAudio/) && has(/audio\.unlock/), 'sound starts only after the first tap or key press', 'sound may start before any user action');
  check(has(/__mirza_probe__/), 'saved data falls back to memory if storage is blocked', 'storage is not guarded; a blocked storage may stop the game');
  check(has(/id="portal-hooks"/) && has(/window\.MirzaHooks/), 'hook block for portal events is present (no SDK inside)', 'hook block for portal events is missing');
  check(has(/id="msg"/) && has(/errorScreenText/), 'a clean error screen is present', 'no clean error screen');
  check(has(/<noscript>/i), 'shows a message when JavaScript is off', 'no noscript message', 'WARN');
  check(has(/id="boot"/), 'shows a loading line until the game starts', 'no loading line', 'WARN');
  if (has(/new Function\s*\(|\beval\s*\(/)) {
    out.push(line('WARN', 'the code builds functions from text (new Function or eval); some sites or browsers may block that, so check the site\'s current rules'));
  }
  if (portal === 'crazygames') {
    out.push(line('WARN', 'CrazyGames needs its own SDK for a full launch (gameplay start, game over, mute setting); this file does not include it. Add it yourself in the hook block, then run the check again'));
  }
  if (portal === 'itch' && !zipped) {
    out.push(line('WARN', 'itch.io takes a multi-file HTML5 upload as a zip with index.html at the top; make it with --portal itch'));
  }
  return out;
}

// Checks a zip (as bytes). Returns [{ level, text }] for the zip, followed by the checks for index.html.
export function checkZip(buf, options = {}) {
  let files;
  try {
    files = readZip(buf);
  } catch (err) {
    return [line('FAIL', `the zip cannot be read (${err.message})`)];
  }
  const out = [];
  out.push(files.has('index.html')
    ? line('PASS', 'index.html is at the top of the zip')
    : line('FAIL', 'index.html is missing at the top of the zip'));
  out.push(files.size <= LIMITS.zipEntriesMax
    ? line('PASS', `${files.size} file(s) in the zip; under the itch.io limit of 1,000`)
    : line('FAIL', `${files.size} files; itch.io allows at most 1,000`));
  let total = 0;
  let longest = '';
  let biggest = 0;
  let badPath = null;
  for (const [name, data] of files) {
    total += data.length;
    biggest = Math.max(biggest, data.length);
    if (name.length > longest.length) longest = name;
    if (name.startsWith('/') || name.split('/').includes('..') || name.includes('\\')) badPath = name;
  }
  out.push(longest.length <= LIMITS.zipPathMax
    ? line('PASS', `longest file path is ${longest.length} characters; under 240`)
    : line('FAIL', `a file path is ${longest.length} characters; itch.io allows 240`));
  out.push(badPath === null
    ? line('PASS', 'all paths are relative')
    : line('FAIL', 'a path is absolute or goes up a folder, which sites reject'));
  out.push(total <= LIMITS.zipExtractedMax && biggest <= LIMITS.zipSingleFileMax
    ? line('PASS', `total after unzip is ${kb(total)}`)
    : line('FAIL', `total after unzip is ${kb(total)}; itch.io allows 500 MB in all and 200 MB for one file`));
  const index = files.get('index.html');
  if (index) {
    out.push(...checkHtml(index.toString('utf8'), { size: index.length, portal: options.portal || null, zipped: true }));
  }
  return out;
}

export function summarize(results) {
  const fails = results.filter((r) => r.level === 'FAIL').length;
  const warns = results.filter((r) => r.level === 'WARN').length;
  return { fails, warns, ok: fails === 0 };
}

function kb(n) {
  return n >= 1024 * 1024 ? `${(n / (1024 * 1024)).toFixed(1)} MB` : `${Math.round(n / 1024)} KB`;
}
