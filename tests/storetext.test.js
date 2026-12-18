// The store-text drafts and the committed portal zips: the drafts follow the style rules, and the
// zips hold exactly the page that bin/export.js would build (so they do not drift).
import { test, assert } from './harness.js';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GAMES, storeText } from '../src/storetext.js';
import { readZip } from '../src/zip.js';
import { pageFor } from '../bin/portal-pack.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const EMOJI = /\p{Extended_Pictographic}/u;

test('store text: three games, each with a unique name and a real example file', () => {
  assert.equal(GAMES.length, 3);
  assert.equal(new Set(GAMES.map((g) => g.slug)).size, 3);
  for (const g of GAMES) {
    assert.ok(existsSync(join(ROOT, 'examples', g.file)), `${g.file} exists`);
  }
});

test('store text: every game has English and Hinglish short text and controls', () => {
  for (const g of GAMES) {
    for (const field of [g.short, g.controls]) {
      assert.ok(field.en && field.en.length > 0, `${g.slug} has English text`);
      assert.ok(field.hi && field.hi.length > 0, `${g.slug} has Hinglish text`);
    }
  }
});

test('store text: no exclamation marks and no emoji in any draft', () => {
  for (const g of GAMES) {
    const all = [g.title, g.short.en, g.short.hi, g.controls.en, g.controls.hi, storeText(g)].join('\n');
    assert.ok(!all.includes('!'), `${g.slug} has no exclamation mark`);
    assert.ok(!EMOJI.test(all), `${g.slug} has no emoji`);
  }
});

test('store text: the short text stays near 150 characters', () => {
  for (const g of GAMES) {
    assert.ok(g.short.en.length <= 160, `${g.slug} English short text is ${g.short.en.length} characters`);
    assert.ok(g.short.hi.length <= 160, `${g.slug} Hinglish short text is ${g.short.hi.length} characters`);
  }
});

test('store text: the text file names the title and says nothing was uploaded', () => {
  for (const g of GAMES) {
    const text = storeText(g);
    assert.ok(text.startsWith(g.title));
    assert.ok(text.includes('Short description (Hinglish)'));
    assert.ok(text.includes('Nothing is uploaded'));
  }
});

test('portal: each committed zip has a page that matches a fresh build', () => {
  for (const g of GAMES) {
    const zip = readFileSync(join(ROOT, 'exports', 'portal', `${g.slug}.zip`));
    const files = readZip(zip);
    assert.equal(files.size, 1, `${g.slug} zip holds one file`);
    assert.equal(files.get('index.html').toString('utf8'), pageFor(g), `${g.slug} zip is current`);
  }
});

test('portal: each committed store-text file matches the draft', () => {
  for (const g of GAMES) {
    const onDisk = readFileSync(join(ROOT, 'exports', 'portal', `${g.slug}-store-text.txt`), 'utf8');
    assert.equal(onDisk, storeText(g), `${g.slug} store text is current`);
  }
});
