// The portal checker: a real export should pass, and broken pages and zips should fail with a reason.
import { test, assert } from './harness.js';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkHtml, checkZip, summarize, LIMITS } from '../src/portalcheck.js';
import { makeZip } from '../src/zip.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const real = readFileSync(join(ROOT, 'exports', 'coin-hop.html'), 'utf8');

const fails = (results) => results.filter((r) => r.level === 'FAIL').map((r) => r.text);
const warns = (results) => results.filter((r) => r.level === 'WARN').map((r) => r.text);

test('portal check: a committed export has no FAIL lines', () => {
  const results = checkHtml(real, { portal: 'generic' });
  assert.deepEqual(fails(results), []);
  assert.equal(summarize(results).ok, true);
});

test('portal check: the only warning on a generic export is the function-from-text note', () => {
  const results = checkHtml(real, { portal: 'generic' });
  assert.equal(warns(results).length, 1);
  assert.ok(/new Function|eval/.test(warns(results)[0]));
});

test('portal check: crazygames export warns that the site SDK is not inside', () => {
  const results = checkHtml(real, { portal: 'crazygames' });
  assert.ok(warns(results).some((w) => /CrazyGames needs its own SDK/.test(w)));
  assert.equal(summarize(results).ok, true, 'a warning is not a failure');
});

test('portal check: a plain html file for itch warns to make the zip', () => {
  const results = checkHtml(real, { portal: 'itch' });
  assert.ok(warns(results).some((w) => /zip with index.html/.test(w)));
  const zipped = checkHtml(real, { portal: 'itch', zipped: true });
  assert.ok(!warns(zipped).some((w) => /zip with index.html/.test(w)));
});

test('portal check: an internet address in the page is a FAIL', () => {
  const bad = real.replace('<title>', '<!-- see https://example.com --><title>');
  assert.ok(fails(checkHtml(bad)).some((f) => /internet address/.test(f)));
});

test('portal check: a linked outside script is a FAIL', () => {
  const bad = real.replace('<title>', '<script src="game.js"></script><title>');
  assert.ok(fails(checkHtml(bad)).some((f) => /outside script/.test(f)));
});

test('portal check: a page that can scroll is a FAIL', () => {
  const bad = real.replace('overflow: hidden', 'overflow: auto');
  assert.ok(fails(checkHtml(bad)).some((f) => /scroll/.test(f)));
});

test('portal check: a missing canvas is a FAIL', () => {
  const bad = real.replace('<canvas id="screen"', '<canvas id="other"');
  assert.ok(fails(checkHtml(bad)).some((f) => /game canvas/.test(f)));
});

test('portal check: a page with no hook block is a FAIL', () => {
  const bad = real.replace('id="portal-hooks"', 'id="old-hooks"');
  assert.ok(fails(checkHtml(bad)).some((f) => /hook block/.test(f)));
});

test('portal check: a page over the CrazyGames initial size is a FAIL', () => {
  const size = LIMITS.crazygamesInitialBytes + 1;
  assert.ok(fails(checkHtml(real, { size })).some((f) => /50 MB/.test(f)));
});

test('portal check: a page over our own 8 MB target is a WARN, not a FAIL', () => {
  const size = LIMITS.ownSizeWarnBytes + 1;
  const results = checkHtml(real, { size });
  assert.ok(warns(results).some((w) => /own 8 MB target/.test(w)));
  assert.equal(fails(results).length, 0);
});

test('portal check: a zip made by the exporter passes the zip checks', () => {
  const zip = makeZip([{ name: 'index.html', data: real }]);
  assert.deepEqual(fails(checkZip(zip, { portal: 'itch' })), []);
});

test('portal check: a zip without index.html at the top is a FAIL', () => {
  const zip = makeZip([{ name: 'game/index.html', data: real }]);
  assert.ok(fails(checkZip(zip)).some((f) => /index.html is missing/.test(f)));
});

test('portal check: a path longer than 240 characters is a FAIL', () => {
  const long = `a/${'b'.repeat(250)}.txt`;
  const zip = makeZip([{ name: 'index.html', data: real }, { name: long, data: 'x' }]);
  assert.ok(fails(checkZip(zip)).some((f) => /240/.test(f)));
});

test('portal check: a path that goes up a folder is a FAIL', () => {
  const zip = makeZip([{ name: 'index.html', data: real }, { name: '../escape.txt', data: 'x' }]);
  assert.ok(fails(checkZip(zip)).some((f) => /absolute or goes up/.test(f)));
});

test('portal check: a damaged zip is a FAIL, not a crash', () => {
  const results = checkZip(Buffer.from('not a zip at all, just some bytes'));
  assert.equal(results.length, 1);
  assert.equal(results[0].level, 'FAIL');
  assert.ok(/cannot be read/.test(results[0].text));
});

test('portal check: summarize counts fails and warns', () => {
  const s = summarize([{ level: 'PASS', text: 'a' }, { level: 'WARN', text: 'b' }, { level: 'FAIL', text: 'c' }]);
  assert.deepEqual(s, { fails: 1, warns: 1, ok: false });
});
