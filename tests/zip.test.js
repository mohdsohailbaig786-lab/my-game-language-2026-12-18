// The zip writer and reader in src/zip.js, using Node built-ins only.
import { test, assert } from './harness.js';
import { crc32, makeZip, readZip } from '../src/zip.js';

test('zip: crc32 matches the standard check value', () => {
  assert.equal(crc32(Buffer.from('123456789')), 0xcbf43926);
  assert.equal(crc32(Buffer.alloc(0)), 0);
});

test('zip: files written come back the same, with index.html', () => {
  const html = '<!doctype html><title>x</title>'.repeat(40);
  const zip = makeZip([
    { name: 'index.html', data: html },
    { name: 'img/readme.txt', data: 'hello ünïcode' },
  ]);
  const files = readZip(zip);
  assert.equal(files.get('index.html').toString('utf8'), html);
  assert.equal(files.get('img/readme.txt').toString('utf8'), 'hello ünïcode');
  assert.equal(files.size, 2);
});

test('zip: the same input always gives the same bytes', () => {
  const a = makeZip([{ name: 'index.html', data: 'abc' }]);
  const b = makeZip([{ name: 'index.html', data: 'abc' }]);
  assert.ok(a.equals(b));
});

test('zip: a damaged file is refused, not silently read', () => {
  const zip = makeZip([{ name: 'index.html', data: 'hello world hello world' }]);
  const bad = Buffer.from(zip);
  // flip one byte inside the stored data (after the 30-byte local header and the 10-byte name)
  bad[30 + 10 + 2] ^= 0xff;
  assert.throws(() => readZip(bad));
});

test('zip: a file that is not a zip is refused', () => {
  assert.throws(() => readZip(Buffer.from('<html></html>')), /zip/);
});
