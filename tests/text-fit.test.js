// Every fixed text line in every example, in both dialects, must fit the 320 px picture.
// The game font is 16 px monospace, about 9.6 px per character. Lines built from variables
// are not checked here; their HUD lines are kept short by hand.
import { test, assert } from './harness.js';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const EXAMPLES = join(here, '..', 'examples');
const CHAR_PX = 9.6;
const PICTURE_PX = 320;

const files = [
  ...readdirSync(EXAMPLES).filter((f) => f.endsWith('.mg')).map((f) => join(EXAMPLES, f)),
  ...readdirSync(join(EXAMPLES, 'ur')).filter((f) => f.endsWith('.mgur')).map((f) => join(EXAMPLES, 'ur', f)),
];

// Finds literal text(...) calls: text("words", x, y. Returns the overflowing ones.
function overflows(src) {
  const out = [];
  const re = /text\("((?:[^"\\]|\\.)*)",\s*(\d+),\s*(\d+)/g;
  let m;
  while ((m = re.exec(src))) {
    const end = Number(m[2]) + m[1].length * CHAR_PX;
    if (end > PICTURE_PX) out.push(`x ${m[2]} y ${m[3]} "${m[1]}" ends at ${Math.round(end)} px`);
  }
  return out;
}

test('text fit: the examples list is not empty in either dialect', () => {
  assert.ok(files.filter((f) => f.endsWith('.mg')).length >= 9, 'English examples found');
  assert.ok(files.filter((f) => f.endsWith('.mgur')).length >= 9, 'Roman Urdu examples found');
});

for (const f of files) {
  test(`text fit: ${f.slice(f.indexOf('examples'))} has no text line past the picture edge`, () => {
    const bad = overflows(readFileSync(f, 'utf8'));
    assert.deepEqual(bad, [], 'lines that run off the picture');
  });
}
