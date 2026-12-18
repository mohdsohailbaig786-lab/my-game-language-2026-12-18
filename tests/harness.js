// A tiny test runner: no dependencies. Each test is a name and a function that throws on failure.
import assert from 'node:assert/strict';

const tests = [];
export function test(name, fn) {
  tests.push({ name, fn });
}
export { assert };

export async function runAll() {
  let failed = 0;
  for (const t of tests) {
    try {
      await t.fn();
      console.log(`ok   ${t.name}`);
    } catch (err) {
      failed++;
      console.log(`FAIL ${t.name}`);
      console.log(`     ${String(err && err.message ? err.message : err).split('\n').join('\n     ')}`);
    }
  }
  console.log(`\n${tests.length - failed} passed, ${failed} failed`);
  return failed;
}
