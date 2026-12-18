// Runs every test file. Usage: npm test
import { runAll } from './harness.js';
import './lang.test.js';
import './game.test.js';

const failed = await runAll();
process.exit(failed ? 1 : 0);
