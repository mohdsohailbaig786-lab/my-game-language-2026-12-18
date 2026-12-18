// The maze runner example, in both dialects. Every check runs the real example file.
import { readFileSync } from 'node:fs';
import { test, assert } from './harness.js';
import { createGame, replayGame, globalsOf, check } from '../src/mirza.js';

const DIALECTS = [
  { file: 'maze.mg', dialect: 'en', label: 'English' },
  { file: 'ur/maze.mgur', dialect: 'ur', label: 'Roman Urdu' },
];

const WALL = '#334155';
const EXIT = '#4ade80';

const load = (file) => readFileSync(new URL(`../examples/${file}`, import.meta.url), 'utf8');

// A stand-in for the browser's saved storage.
function memoryStorage() {
  const data = new Map();
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
  };
}

function start(file, dialect, extra = {}) {
  const made = createGame(load(file), { dialect, seed: 5, ...extra });
  made.game.start();
  return made;
}

// Presses the given keys for one frame, then lets them go.
function step(made, keys = []) {
  keys.forEach((k) => made.game.press(k));
  made.game.tick();
  keys.forEach((k) => made.game.release(k));
}

// Sets a top-level value of the program (a number, text or true or false).
function setGlobal(made, name, value) {
  const i = made.vm.p.globalNames.indexOf(name);
  assert.notEqual(i, -1, `no global named ${name}`);
  made.vm.globals[i] = value;
}

const KEY_FOR = { '1,0': 'ArrowRight', '-1,0': 'ArrowLeft', '0,1': 'ArrowDown', '0,-1': 'ArrowUp' };
const MOVES = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// Finds the keys that collect every gem of the current maze and then reach the exit. The walls
// come from the game's own picture of the maze. Returns null if there is no way.
function solvePath(made) {
  const g = globalsOf(made.vm);
  const cells = made.game.sprites[g.curMap].cells;
  const H = cells.length;
  const W = cells[0].length;
  const gems = g.gems;
  const gemBit = new Map(gems.map((gem, i) => [`${gem.c},${gem.r}`, 1 << i]));
  const full = (1 << gems.length) - 1;
  let mask0 = 0;
  gems.forEach((gem, i) => { if (gem.got) mask0 |= 1 << i; });
  const startKey = `${g.player.c},${g.player.r},${mask0}`;
  const parent = new Map([[startKey, null]]);
  const queue = [[g.player.c, g.player.r, mask0]];
  while (queue.length) {
    const [c, r, mask] = queue.shift();
    if (mask === full && cells[r][c] === EXIT) {
      const keys = [];
      let key = `${c},${r},${mask}`;
      while (parent.get(key)) {
        const { prev, move } = parent.get(key);
        keys.push(move);
        key = prev;
      }
      return keys.reverse();
    }
    for (const [dc, dr] of MOVES) {
      const nc = c + dc;
      const nr = r + dr;
      if (nc < 0 || nr < 0 || nc >= W || nr >= H || cells[nr][nc] === WALL) continue;
      const nm = mask | (gemBit.get(`${nc},${nr}`) || 0);
      const key = `${nc},${nr},${nm}`;
      if (parent.has(key)) continue;
      parent.set(key, { prev: `${c},${r},${mask}`, move: KEY_FOR[`${dc},${dr}`] });
      queue.push([nc, nr, nm]);
    }
  }
  return null;
}

// Plays the whole game with the solver's keys. The ghosts are emptied first, so the check is
// only about the maze: every maze must be possible to finish with these moves.
function solveAll(made) {
  const keysPerLevel = [];
  for (let n = 1; n <= 3; n++) {
    assert.equal(globalsOf(made.vm).level, n);
    globalsOf(made.vm).ghosts.length = 0;
    const keys = solvePath(made);
    assert.notEqual(keys, null, `maze ${n} has no path`);
    keysPerLevel.push(keys);
    keys.forEach((k) => step(made, [k]));
  }
  return keysPerLevel;
}

for (const d of DIALECTS) {
  const tag = (name) => `${d.label} maze: ${name}`;

  test(tag('the program checks with no errors'), () => {
    const res = check(load(d.file), { dialect: d.dialect });
    assert.equal(res.ok, true);
    assert.deepEqual(res.errors, []);
  });

  test(tag('Enter starts maze 1 with 3 lives, 0 points, 5 gems, runner at the start'), () => {
    const made = start(d.file, d.dialect);
    assert.equal(made.vm.sceneName(), 'title');
    step(made, ['Enter']);
    assert.equal(made.vm.sceneName(), 'play');
    const g = globalsOf(made.vm);
    assert.equal(g.level, 1);
    assert.equal(g.score, 0);
    assert.equal(g.lives, 3);
    assert.equal(g.gems.length, 5);
    assert.deepEqual({ c: g.player.c, r: g.player.r }, { c: 1, r: 1 });
  });

  test(tag('each arrow key press moves one square, and walls stop the runner'), () => {
    const made = start(d.file, d.dialect);
    step(made, ['Enter']);
    step(made, ['ArrowLeft']);
    assert.deepEqual({ c: globalsOf(made.vm).player.c, r: globalsOf(made.vm).player.r }, { c: 1, r: 1 });
    step(made, ['ArrowDown']);
    assert.deepEqual({ c: globalsOf(made.vm).player.c, r: globalsOf(made.vm).player.r }, { c: 1, r: 2 });
    step(made, ['ArrowUp']);
    assert.deepEqual({ c: globalsOf(made.vm).player.c, r: globalsOf(made.vm).player.r }, { c: 1, r: 1 });
  });

  test(tag('walking onto a gem collects it: 10 points, and the gem is gone'), () => {
    const made = start(d.file, d.dialect);
    step(made, ['Enter']);
    step(made, ['ArrowRight']);
    const g = globalsOf(made.vm);
    assert.equal(g.score, 10);
    assert.equal(g.gems.filter((gem) => gem.got).length, 1);
    step(made, ['ArrowLeft']);
    step(made, ['ArrowRight']);
    assert.equal(globalsOf(made.vm).score, 10);
  });

  test(tag('ghosts walk up and down their corridors and never enter a wall'), () => {
    const made = start(d.file, d.dialect);
    step(made, ['Enter']);
    const seen = [[], []];
    for (let i = 0; i < 300; i++) {
      step(made);
      const ghosts = globalsOf(made.vm).ghosts;
      seen[0].push(ghosts[0].c);
      seen[1].push(ghosts[1].c);
      assert.equal(ghosts[0].r, 3);
      assert.equal(ghosts[1].r, 7);
    }
    assert.deepEqual([Math.min(...seen[0]), Math.max(...seen[0])], [3, 5]);
    assert.deepEqual([Math.min(...seen[1]), Math.max(...seen[1])], [1, 6]);
  });

  test(tag('a new maze starts with the safe time, so a ghost touch does not cost a life yet'), () => {
    const made = start(d.file, d.dialect);
    step(made, ['Enter']);
    const g = globalsOf(made.vm);
    g.ghosts[0].c = g.player.c;
    g.ghosts[0].r = g.player.r;
    step(made);
    assert.equal(globalsOf(made.vm).lives, 3);
  });

  test(tag('a ghost on the runner after the safe time costs one life and sends the runner back'), () => {
    const made = start(d.file, d.dialect);
    step(made, ['Enter']);
    for (let i = 0; i < 61; i++) step(made);
    step(made, ['ArrowRight']);
    const g = globalsOf(made.vm);
    g.ghosts[0].c = g.player.c;
    g.ghosts[0].r = g.player.r;
    step(made);
    const after = globalsOf(made.vm);
    assert.equal(after.lives, 2);
    assert.deepEqual({ c: after.player.c, r: after.player.r }, { c: 1, r: 1 });
  });

  test(tag('running out of lives opens game over, and Enter plays again from zero'), () => {
    const storage = memoryStorage();
    const made = start(d.file, d.dialect, { storage });
    step(made, ['Enter']);
    step(made, ['ArrowRight']);
    setGlobal(made, 'lives', 0);
    step(made);
    assert.equal(made.vm.sceneName(), 'over');
    assert.equal(made.game.best(), 10);
    step(made, ['Enter']);
    assert.equal(made.vm.sceneName(), 'play');
    const g = globalsOf(made.vm);
    assert.equal(g.score, 0);
    assert.equal(g.lives, 3);
    assert.equal(g.level, 1);
  });

  test(tag('reaching the exit with every gem moves on to maze 2 and gives 50 points'), () => {
    const made = start(d.file, d.dialect);
    step(made, ['Enter']);
    const g = globalsOf(made.vm);
    g.gems.forEach((gem) => { gem.got = true; });
    g.player.c = 8;
    g.player.r = 9;
    step(made, ['ArrowRight']);
    const next = globalsOf(made.vm);
    assert.equal(next.level, 2);
    assert.equal(next.score, 50);
    assert.equal(next.gems.length, 5);
    assert.equal(next.ghosts.length, 3);
    assert.deepEqual({ c: next.player.c, r: next.player.r }, { c: 1, r: 1 });
  });

  test(tag('the exit does not finish a maze while a gem is still left'), () => {
    const made = start(d.file, d.dialect);
    step(made, ['Enter']);
    const g = globalsOf(made.vm);
    g.gems.forEach((gem) => { gem.got = true; });
    g.gems[0].got = false;
    g.player.c = 8;
    g.player.r = 9;
    step(made, ['ArrowRight']);
    assert.equal(globalsOf(made.vm).level, 1);
    assert.equal(globalsOf(made.vm).score, 0);
  });

  test(tag('every maze can be finished, and finishing maze 3 opens the won screen'), () => {
    const storage = memoryStorage();
    const made = start(d.file, d.dialect, { storage });
    step(made, ['Enter']);
    const keys = solveAll(made);
    assert.equal(keys.length, 3);
    assert.equal(made.vm.sceneName(), 'won');
    const g = globalsOf(made.vm);
    assert.equal(g.lives, 3);
    // 19 gems at 10 points, and 3 mazes at 50 points.
    assert.equal(g.score, 19 * 10 + 3 * 50);
    assert.equal(made.game.best(), 340);
    step(made, ['Enter']);
    assert.equal(made.vm.sceneName(), 'play');
    assert.equal(globalsOf(made.vm).level, 1);
  });

  test(tag('a touch on the title screen starts the game'), () => {
    const made = start(d.file, d.dialect);
    assert.equal(made.vm.sceneName(), 'title');
    made.game.setPointer(160, 200, true);
    made.game.tick();
    made.game.setPointer(160, 200, false);
    assert.equal(made.vm.sceneName(), 'play');
  });

  test(tag('the same keys replay to the same game state'), () => {
    const src = load(d.file);
    const first = createGame(src, { dialect: d.dialect, seed: 9 });
    const log = first.game.record();
    first.game.start();
    step(first, ['Enter']);
    const keys = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowRight'];
    for (let i = 0; i < 400; i++) {
      step(first, [keys[i % keys.length]]);
    }
    const again = replayGame(src, { dialect: d.dialect, seed: 9 }, log);
    assert.deepEqual(globalsOf(again.vm), globalsOf(first.vm));
    assert.equal(again.vm.sceneName(), first.vm.sceneName());
  });
}

test('the English and Roman Urdu maze games end with the same state', () => {
  const en = start('maze.mg', 'en', { storage: memoryStorage() });
  const ur = start('ur/maze.mgur', 'ur', { storage: memoryStorage() });
  step(en, ['Enter']);
  step(ur, ['Enter']);
  // Both games get the same moves, and the ghosts are emptied in both at the same moments.
  for (let n = 1; n <= 3; n++) {
    const keys = solvePath(en);
    assert.notEqual(keys, null, `maze ${n} has no path`);
    globalsOf(en.vm).ghosts.length = 0;
    globalsOf(ur.vm).ghosts.length = 0;
    keys.forEach((k) => {
      step(en, [k]);
      step(ur, [k]);
    });
  }
  assert.equal(en.vm.sceneName(), 'won');
  assert.equal(ur.vm.sceneName(), en.vm.sceneName());
  assert.deepEqual(globalsOf(ur.vm), globalsOf(en.vm));
});
