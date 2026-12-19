// Snake tests, run in both dialects with the same checks. Each test starts a headless game
// with a fixed seed, presses keys on chosen frames, and looks at the game's own variables.
import { test, assert } from './harness.js';
import { createGame, replayGame, globalsOf } from '../src/mirza.js';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const read = (p) => readFileSync(join(here, '..', 'examples', p), 'utf8');

// The same names in each dialect. The variables are kept in the same order in both files.
const DIALECTS = [
  {
    label: 'English',
    file: 'snake.mg',
    dialect: 'en',
    names: { body: ['xs', 'ys'], food: ['foodX', 'foodY'], over: 'over', score: 'score', started: 'started' },
  },
  {
    label: 'Roman Urdu',
    file: 'ur/snake.mgur',
    dialect: 'ur',
    names: { body: ['jismX', 'jismY'], food: ['khanaX', 'khanaY'], over: 'khatam', score: 'score', started: 'chalu' },
  },
];

const SEED = 4;

// Reads a game variable by its name (the compiled program keeps the names).
function get(made, name) {
  return globalsOf(made.vm)[name];
}

// Changes a game variable from the test. Used to set up a case, like food right in front of the head.
function set(made, name, value) {
  const i = made.program.globalNames.indexOf(name);
  assert.ok(i >= 0, `no variable named ${name}`);
  made.vm.globals[i] = value;
}

// Runs frames. script maps a frame number to the keys pressed on that frame.
function play(made, script, frames) {
  for (let f = 0; f < frames; f++) {
    const keys = script[f] || [];
    keys.forEach((k) => made.game.press(k));
    made.game.tick();
    keys.forEach((k) => made.game.release(k));
  }
}

function cells(made, d) {
  const [xn, yn] = d.names.body;
  return get(made, xn).map((x, i) => [x, get(made, yn)[i]]);
}

for (const d of DIALECTS) {
  const src = read(d.file);
  // Food starts in the bottom-left corner, off the paths these tests walk, so random food
  // cannot change the result. The eat test moves it on purpose.
  const start = () => {
    const made = createGame(src, { dialect: d.dialect, seed: SEED });
    made.game.start();
    set(made, d.names.food[0], 0);
    set(made, d.names.food[1], 24);
    // The game waits on the title screen until a key or a tap, so press Enter once to begin.
    play(made, { 0: ['Enter'] }, 1);
    return made;
  };

  test(`${d.label} snake: it waits on the title screen until a key or tap`, () => {
    const made = createGame(src, { dialect: d.dialect, seed: SEED });
    made.game.start();
    const before = cells(made, d);
    play(made, {}, 30);
    assert.deepEqual(cells(made, d), before, 'nothing moves before the game starts');
    assert.equal(get(made, d.names.over), false);
    play(made, { 0: ['ArrowRight'] }, 1);
    assert.equal(get(made, d.names.started), true, 'an arrow key starts the game');
  });

  test(`${d.label} snake: it starts three cells long, heading right`, () => {
    const made = start();
    assert.deepEqual(cells(made, d), [[5, 12], [4, 12], [3, 12]]);
    assert.equal(get(made, 'dx'), 1);
    assert.equal(get(made, 'dy'), 0);
  });

  test(`${d.label} snake: arrow keys steer the snake, one move every 6 frames`, () => {
    const made = start();
    play(made, { 0: ['ArrowUp'] }, 6);
    assert.deepEqual(cells(made, d)[0], [5, 11]);
    assert.equal(get(made, 'dy'), -1);
    play(made, { 0: ['ArrowLeft'] }, 6);
    assert.deepEqual(cells(made, d)[0], [4, 11]);
  });

  test(`${d.label} snake: two quick turns before one move are both used`, () => {
    const made = start();
    // Heading right: Up on frame 0 and Left on frame 1, before the first move at frame 5.
    play(made, { 0: ['ArrowUp'], 1: ['ArrowLeft'] }, 6);
    assert.deepEqual(cells(made, d)[0], [5, 11], 'first move goes up');
    play(made, {}, 6);
    assert.deepEqual(cells(made, d)[0], [4, 11], 'second move goes left');
    assert.equal(get(made, d.names.over), false);
  });

  test(`${d.label} snake: pressing the same direction twice, or straight back, changes nothing`, () => {
    const made = start();
    play(made, { 0: ['ArrowUp'], 1: ['ArrowUp'], 2: ['ArrowDown'] }, 6);
    assert.deepEqual(cells(made, d)[0], [5, 11]);
    play(made, {}, 6);
    assert.deepEqual(cells(made, d)[0], [5, 10], 'still going up');
  });

  test(`${d.label} snake: it cannot turn straight back onto its own neck`, () => {
    const made = start();
    play(made, { 0: ['ArrowLeft'] }, 6);
    assert.equal(get(made, 'dx'), 1, 'still heading right');
    assert.deepEqual(cells(made, d)[0], [6, 12]);
    assert.equal(get(made, d.names.over), false);
  });

  test(`${d.label} snake: eating food grows the snake by three and raises the score`, () => {
    const made = start();
    const [fx, fy] = d.names.food;
    set(made, fx, 6);
    set(made, fy, 12);
    play(made, {}, 6);
    assert.equal(get(made, d.names.score), 1);
    assert.deepEqual(cells(made, d)[0], [6, 12]);
    assert.equal(cells(made, d).length, 4, 'the eat move adds one cell');
    // New food never lands on the snake.
    const onBody = cells(made, d).some(([x, y]) => x === get(made, fx) && y === get(made, fy));
    assert.equal(onBody, false);
    play(made, {}, 18);
    assert.equal(cells(made, d).length, 6, 'three more moves add the other two cells, so 3 to 6 in total');
    assert.equal(get(made, d.names.score), 1, 'the score only goes up when food is eaten');
  });

  test(`${d.label} snake: hitting the right wall ends the game`, () => {
    const made = start();
    play(made, {}, 400);
    assert.equal(get(made, d.names.over), true);
    assert.equal(get(made, d.names.score), 0);
    assert.deepEqual(cells(made, d)[0], [19, 12], 'the head stops on the last cell');
  });

  test(`${d.label} snake: hitting the top wall ends the game`, () => {
    const made = start();
    play(made, { 0: ['ArrowUp'] }, 300);
    assert.equal(get(made, d.names.over), true);
    assert.deepEqual(cells(made, d)[0], [5, 0]);
  });

  test(`${d.label} snake: running into its own body ends the game`, () => {
    const made = start();
    // A snake of five with its head about to go into the cell just below it, which is body.
    set(made, d.names.body[0], [5, 6, 6, 5, 4, 4]);
    set(made, d.names.body[1], [10, 10, 11, 11, 11, 10]);
    set(made, 'dx', 0);
    set(made, 'dy', 1);
    play(made, {}, 6);
    assert.equal(get(made, d.names.over), true);
    assert.deepEqual(cells(made, d)[0], [5, 10], 'the head did not move into the body');
  });

  test(`${d.label} snake: after game over nothing moves until a touch starts again`, () => {
    const made = start();
    play(made, {}, 400);
    const frozen = cells(made, d);
    play(made, {}, 60);
    assert.deepEqual(cells(made, d), frozen);
    made.game.setPointer(160, 200, true);
    made.game.tick();
    made.game.setPointer(160, 200, false);
    assert.equal(get(made, d.names.over), false);
    assert.deepEqual(cells(made, d)[0], [5, 12]);
  });

  test(`${d.label} snake: a recorded run replays to the same final state`, () => {
    // No edits here: a replay starts from the plain program, so the recorded run must too.
    const made = createGame(src, { dialect: d.dialect, seed: SEED });
    made.game.start();
    const log = made.game.record();
    play(made, { 0: ['ArrowUp'], 30: ['ArrowRight'], 80: ['ArrowDown'], 140: ['ArrowLeft'] }, 260);
    const replayed = replayGame(src, { dialect: d.dialect, seed: SEED }, log);
    assert.deepEqual(globalsOf(replayed.vm), globalsOf(made.vm));
  });
}

test('the English and Roman Urdu snakes behave the same on the same seed and keys', () => {
  const script = { 0: ['ArrowUp'], 40: ['ArrowRight'], 100: ['ArrowDown'], 150: ['ArrowLeft'], 210: ['ArrowUp'] };
  const en = createGame(read('snake.mg'), { dialect: 'en', seed: 13 });
  const ur = createGame(read('ur/snake.mgur'), { dialect: 'ur', seed: 13 });
  en.game.start();
  ur.game.start();
  play(en, script, 900);
  play(ur, script, 900);
  assert.deepEqual(Object.values(globalsOf(ur.vm)), Object.values(globalsOf(en.vm)));
});
