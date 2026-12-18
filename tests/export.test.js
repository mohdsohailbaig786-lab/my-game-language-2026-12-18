// The single-file page: one HTML file, no outside references, the game inside, and the script parses.
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { test, assert } from './harness.js';
import { buildSingleFile, RUNTIME_FILES } from '../src/exporter.js';

const here = dirname(fileURLToPath(import.meta.url));
const ROOT = join(here, '..');

function moduleFiles() {
  const out = {};
  for (const name of RUNTIME_FILES) {
    const dir = name === 'controls.js' ? join(ROOT, 'web') : join(ROOT, 'src');
    out[name] = readFileSync(join(dir, name), 'utf8');
  }
  return out;
}

function scriptOf(html) {
  const m = html.match(/<script>\n([\s\S]*)\n<\/script>/);
  assert.ok(m, 'page has one inline script');
  return m[1];
}

test('export: the page is one HTML file with the game and the runtime inside', () => {
  const src = readFileSync(join(ROOT, 'examples', 'snake.mg'), 'utf8');
  const html = buildSingleFile({ src, dialect: 'en', title: 'Snake <test>', moduleFiles: moduleFiles() });
  assert.ok(html.startsWith('<!doctype html>'), 'starts with a doctype');
  assert.ok(html.includes('<title>Snake &lt;test&gt;</title>'), 'title is escaped');
  assert.ok(html.includes('<canvas id="screen"'), 'has the canvas');
  assert.ok(html.includes('<div id="pad">'), 'has the control pad');
  assert.equal(/https?:\/\//.test(html), false, 'no outside links');
  assert.equal(/<link\s|<script\s+src=/.test(html), false, 'nothing loaded from another file');
});

test('export: the inline script parses and has no import or export left', () => {
  const src = readFileSync(join(ROOT, 'examples', 'snake.mg'), 'utf8');
  const code = scriptOf(buildSingleFile({ src, dialect: 'en', moduleFiles: moduleFiles() }));
  assert.equal(/^(import|export)\s/m.test(code), false);
  assert.doesNotThrow(() => new vm.Script(code));
});

test('export: Urdu example builds with the Urdu dialect and a valid script', () => {
  const src = readFileSync(join(ROOT, 'examples', 'ur', 'snake.mgur'), 'utf8');
  const html = buildSingleFile({ src, dialect: 'ur', title: 'Saanp', moduleFiles: moduleFiles() });
  assert.ok(html.includes('<html lang="ur">'), 'page language is Urdu');
  assert.doesNotThrow(() => new vm.Script(scriptOf(html)));
});

test('export: a missing runtime file is reported by name', () => {
  const files = moduleFiles();
  delete files['sprites.js'];
  assert.throws(
    () => buildSingleFile({ src: 'when start {\n}\n', dialect: 'en', moduleFiles: files }),
    /missing runtime file sprites\.js/,
  );
});

// The committed pages in exports/ must match what the builder makes from the current source.
const COMMITTED = [
  ['coins.mg', 'en', 'Coin Hop', 'coin-hop.html'],
  ['shooter.mg', 'en', 'Space Shooter', 'space-shooter.html'],
  ['maze.mg', 'en', 'Maze Runner', 'maze-runner.html'],
  ['tile-pick.mg', 'en', 'Tile Pick', 'tile-pick.html'],
  ['sky-hop.mg', 'en', 'Sky Hop', 'sky-hop.html'],
  ['brick-breaker.mg', 'en', 'Brick Breaker', 'brick-breaker.html'],
];
for (const [example, dialect, title, out] of COMMITTED) {
  test(`export: exports/${out} matches the current build of examples/${example}`, () => {
    const src = readFileSync(join(ROOT, 'examples', example), 'utf8');
    const built = buildSingleFile({ src, dialect, title, moduleFiles: moduleFiles() });
    const committed = readFileSync(join(ROOT, 'exports', out), 'utf8');
    assert.equal(committed, built, 'rebuild with: node bin/export.js examples/' + example + ' exports/' + out + ' --title "' + title + '"');
  });
}
