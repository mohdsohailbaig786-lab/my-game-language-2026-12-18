// The playground's error view (src/errorview.js), the example list (web/examples.js) and the
// page's error code. Node only: the page is checked as text, no real browser was used.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { test, assert } from './harness.js';
import { compileSource, dialectFor } from '../src/mirza.js';
import { MgError } from '../src/errors.js';
import { describeError, caretFor, errorText } from '../src/errorview.js';
import { EXAMPLES } from '../web/examples.js';

const root = (p) => new URL(`../${p}`, import.meta.url);
const read = (p) => readFileSync(root(p), 'utf8');

// Compiles a program that must fail and returns the error it throws.
function errorFrom(src, dialect) {
  try {
    compileSource(src, { dialect });
  } catch (err) {
    return err;
  }
  throw new Error('the program was expected to fail');
}

test('errorview: an English error gives the line, the column, the source line and a caret under the column', () => {
  const src = 'const speed = 3\nwhen start {\n  speed = 4\n}\n';
  const view = describeError(errorFrom(src, 'en'), { source: src, dialect: 'en' });
  assert.equal(view.where, 'Line 3, column 3');
  assert.equal(view.sourceLine, '  speed = 4');
  assert.equal(view.caret, '  ^');
  assert.match(view.message, /is a constant \(set with "const"\) and cannot get a new value/);
  assert.equal(view.line, 3);
  assert.equal(view.col, 3);
});

test('errorview: a Roman Urdu error uses the Roman Urdu message and labels', () => {
  const src = 'pakka speed = 3\nkaam bump() {\n  speed = 4\n}\n';
  const view = describeError(errorFrom(src, 'ur'), { source: src, dialect: 'ur' });
  assert.match(view.message, /pakka \(const\) hai, is ki value nayi nahi ho sakti/);
  assert.equal(view.where, 'Qatar 3, column 3');
  assert.equal(view.sourceLine, '  speed = 4');
  assert.equal(view.caret, '  ^');
});

test('errorview: a Roman Urdu error without its own Roman Urdu text still shows the English message', () => {
  const err = new MgError('Something is wrong', { line: 1, col: 1 });
  const view = describeError(err, { source: 'x', dialect: 'ur' });
  assert.equal(view.message, 'Something is wrong');
});

test('errorview: the hint line is in the language of the program', () => {
  const err = new MgError('"scroe" is not a name', { line: 2, col: 4, hint: 'score' });
  const en = describeError(err, { source: 'a\n   scroe', dialect: 'en' });
  assert.equal(en.hint, 'Did you mean "score"?');
  const ur = describeError(err, { source: 'a\n   scroe', dialect: 'ur' });
  assert.equal(ur.hint, 'Kya aap ka matlab "score" tha?');
  assert.equal(errorText(en), '"scroe" is not a name (Line 2, column 4) Did you mean "score"?');
});

test('errorview: the caret copies tabs, so it lines up under the column', () => {
  assert.equal(caretFor('\tabc', 3), '\t ^');
  assert.equal(caretFor('abc', 1), '^');
  assert.equal(caretFor('abc', 0), '^');
});

test('errorview: an error with no position has no location, source line or caret', () => {
  const view = describeError(new MgError('Bad start'), { source: 'let x = 1', dialect: 'en' });
  assert.equal(view.where, '');
  assert.equal(view.sourceLine, '');
  assert.equal(view.caret, '');
});

test('errorview: a line past the end of the source shows no source line', () => {
  const view = describeError(new MgError('Bad', { line: 9, col: 2 }), { source: 'one line', dialect: 'en' });
  assert.equal(view.where, 'Line 9, column 2');
  assert.equal(view.sourceLine, '');
  assert.equal(view.caret, '');
});

test('errorview: something that is not a game error gets a plain message', () => {
  const view = describeError(new TypeError('boom'), { source: 'x', dialect: 'en' });
  assert.equal(view.message, 'Something went wrong.');
  assert.equal(view.where, '');
});

test('examples: the dropdown lists every file in examples/ and examples/ur/, once each', () => {
  const onDisk = [];
  for (const dir of ['examples', 'examples/ur']) {
    for (const f of readdirSync(root(dir))) {
      if (f.endsWith('.mg') || f.endsWith('.mgur')) onDisk.push(dir === 'examples' ? f : `ur/${f}`);
    }
  }
  const listed = EXAMPLES.map((e) => e.file);
  assert.deepEqual([...listed].sort(), onDisk.sort());
  assert.equal(new Set(listed).size, listed.length, 'no file listed twice');
});

test('examples: each dropdown entry has a label and a dialect that matches its file name', () => {
  for (const e of EXAMPLES) {
    assert.ok(e.label && e.label.length > 0, `${e.file} has a label`);
    assert.equal(e.dialect, dialectFor(e.file.split('/').pop()), `${e.file} dialect`);
    assert.equal(existsSync(root(`examples/${e.file}`)), true, `${e.file} exists`);
  }
});

test('examples: Sky Hop is in the dropdown in both languages', () => {
  const labels = EXAMPLES.map((e) => e.label);
  assert.ok(labels.includes('Sky Hop (English)'));
  assert.ok(labels.includes('Sky Hop (Roman Urdu)'));
});

test('page: the error box is built with text only, and the page uses the shared modules', () => {
  const html = read('web/index.html');
  assert.equal(html.includes('innerHTML'), false, 'no innerHTML anywhere in the page');
  assert.match(html, /import \{ describeError \} from '..\/src\/errorview.js'/);
  assert.match(html, /import \{ EXAMPLES \} from '.\/examples.js'/);
  assert.match(html, /function showError\(err, source, dialect\)/);
  assert.match(html, /code\.textContent = view\.sourceLine/);
  assert.equal(html.includes('err.format ?'), false, 'the old error text code is gone');
});
