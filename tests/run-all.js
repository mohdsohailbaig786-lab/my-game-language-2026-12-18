// Runs every test file. Usage: npm test
import { runAll } from './harness.js';
import './lang.test.js';
import './game.test.js';
import './loops.test.js';
import './dodge.test.js';
import './errors.test.js';
import './snake.test.js';
import './records-scenes.test.js';
import './sprites-sounds.test.js';
import './shooter.test.js';
import './particles.test.js';
import './animation.test.js';
import './urdu-errors.test.js';
import './coins.test.js';
import './touch-controls.test.js';
import './maze.test.js';
import './js-backend.test.js';
import './export.test.js';
import './portal.test.js';
import './portal-helpers.test.js';
import './portal-page.test.js';
import './zip.test.js';
import './portalcheck.test.js';
import './storetext.test.js';

const failed = await runAll();
process.exit(failed ? 1 : 0);
