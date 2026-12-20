// Doc proof: every built-in (except the internal ones that start with _) is written in docs/GAME-API.md.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, assert } from './harness.js';
import { BUILTINS } from '../src/game.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const api = readFileSync(join(ROOT, 'docs', 'GAME-API.md'), 'utf8');

test('docs: every public built-in is written in docs/GAME-API.md', () => {
  const missing = [...BUILTINS.keys()].filter((name) => !name.startsWith('_') && !api.includes('`' + name));
  assert.deepEqual(missing, [], 'add these to docs/GAME-API.md: ' + missing.join(', '));
});

test('docs: sign is documented with what it returns', () => {
  assert.match(api, /`sign\(v\)`: number ka nishan\. Positive ho to 1, manfi ho to -1, aur 0 ho to 0\./);
});
