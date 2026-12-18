// Records, scenes, switch and the small standard library. Each check runs in both dialects.
import { test, assert } from './harness.js';
import { createGame, replayGame, globalsOf, check } from '../src/mirza.js';
import { MgError } from '../src/errors.js';

// The same words in each dialect. Every test body below uses these names, so both dialects get the same checks.
const WORDS = {
  en: { let: 'let', scene: 'scene', enter: 'enter', every: 'every', frame: 'frame', when: 'when', key: 'key', switch: 'switch', print: 'print', dialect: 'en', label: 'English', false: 'false',
    says: { noScene: /There is no scene named "lost"/, twice: /written twice/, fieldTwice: /written twice in this record/, oneEnter: /only one enter block/ } },
  ur: { let: 'rakho', scene: 'manzar', enter: 'dakhil', every: 'har', frame: 'frame', when: 'jab', key: 'key', switch: 'badlo', print: 'likho', dialect: 'ur', label: 'Roman Urdu', false: 'jhoot',
    says: { noScene: /"lost" naam ka koi manzar nahi hai/, twice: /do baar likha gaya hai/, fieldTwice: /do baar likha gaya hai/, oneEnter: /sirf ek dakhil block ho sakta hai/ } },
};

// A title, play and over screen. The player moves only while the play screen is on.
const screens = (w) => `${w.let} player = { x: 10, y: 20 }
${w.scene} title {
  ${w.enter} { ${w.print}("title") }
  ${w.when} ${w.key} "Enter" { ${w.switch} play }
}
${w.scene} play {
  ${w.enter} { player.x = 0 }
  ${w.every} ${w.frame} { player.x = player.x + 1 }
  ${w.when} ${w.key} "Enter" { ${w.switch} over }
}
${w.scene} over {
  ${w.enter} { ${w.print}("over") }
}
`;

// Runs a game, with the printed lines collected.
function start(src, dialect, extra = {}) {
  const printed = [];
  const made = createGame(src, { dialect, seed: 7, onPrint: (line) => printed.push(line), ...extra });
  made.game.start();
  return { ...made, printed };
}

function ticks(made, n, keys = []) {
  keys.forEach((k) => made.game.press(k));
  made.game.tick();
  keys.forEach((k) => made.game.release(k));
  for (let i = 1; i < n; i++) made.game.tick();
}

// Runs a check, and returns the error the program throws (fails if it does not throw).
function errorOf(fn) {
  try {
    fn();
  } catch (err) {
    if (err instanceof MgError) return err;
    throw err;
  }
  assert.fail('the program should have stopped with an error');
  return null;
}

for (const w of Object.values(WORDS)) {
  const tag = (name) => `${w.label}: ${name}`;

  test(tag('the first scene starts by itself and its enter block runs'), () => {
    const made = start(screens(w), w.dialect);
    assert.equal(made.vm.sceneName(), 'title');
    assert.deepEqual(made.printed, ['title']);
  });

  test(tag('Enter moves to play, and only the play screen moves the player'), () => {
    const made = start(screens(w), w.dialect);
    ticks(made, 2, ['Enter']);
    assert.equal(made.vm.sceneName(), 'play');
    // The Enter tick switches and resets x to 0, then the frame block adds 1. The next tick adds 1 more.
    assert.equal(globalsOf(made.vm).player.x, 2);
    assert.equal(globalsOf(made.vm).player.y, 20);
  });

  test(tag('a second Enter moves to over, and the player stops moving'), () => {
    const made = start(screens(w), w.dialect);
    ticks(made, 2, ['Enter']);
    ticks(made, 1, ['Enter']);
    assert.equal(made.vm.sceneName(), 'over');
    const x = globalsOf(made.vm).player.x;
    ticks(made, 5);
    assert.equal(globalsOf(made.vm).player.x, x);
    assert.deepEqual(made.printed, ['title', 'over']);
  });

  test(tag('record fields can be read, written and printed'), () => {
    const src = `${w.let} p = { x: 1, y: 2 }
p.x = p.x + 5
${w.let} s = p.x + p.y
${w.print}(p)
`;
    const made = start(src, w.dialect);
    assert.deepEqual(made.printed, ['{ x: 6, y: 2 }']);
    assert.equal(globalsOf(made.vm).s, 8);
  });

  test(tag('reading a field that does not exist stops with a line number'), () => {
    const src = `${w.let} p = { x: 1 }
${w.print}(p.z)
`;
    const err = errorOf(() => start(src, w.dialect));
    assert.match(err.message, /has no field "z"/);
    assert.equal(err.line, 2);
  });

  test(tag('writing a field that does not exist stops with a line number'), () => {
    const src = `${w.let} p = { x: 1 }
p.z = 3
`;
    const err = errorOf(() => start(src, w.dialect));
    assert.match(err.message, /has no field "z"/);
    assert.equal(err.line, 2);
  });

  test(tag('a field on a number is a friendly error'), () => {
    const src = `${w.let} n = 5
${w.print}(n.x)
`;
    const err = errorOf(() => start(src, w.dialect));
    assert.match(err.message, /is a field of a record, but this is number 5/);
  });

  test(tag('switching to a scene that does not exist is caught before the game runs'), () => {
    const src = `${w.scene} a {
  ${w.enter} { ${w.switch} lost }
}
`;
    const res = check(src, { dialect: w.dialect });
    assert.equal(res.ok, false);
    assert.match(res.errors[0], w.says.noScene);
    assert.match(res.errors[0], /line 2/);
  });

  test(tag('a scene name written twice is an error'), () => {
    const src = `${w.scene} a { }
${w.scene} a { }
`;
    const res = check(src, { dialect: w.dialect });
    assert.equal(res.ok, false);
    assert.match(res.errors[0], w.says.twice);
  });

  test(tag('a record field written twice is an error'), () => {
    const res = check(`${w.let} p = { x: 1, x: 2 }\n`, { dialect: w.dialect });
    assert.equal(res.ok, false);
    assert.match(res.errors[0], w.says.fieldTwice);
  });

  test(tag('a scene can have only one enter block'), () => {
    const src = `${w.scene} a {
  ${w.enter} { }
  ${w.enter} { }
}
`;
    const res = check(src, { dialect: w.dialect });
    assert.equal(res.ok, false);
    assert.match(res.errors[0], w.says.oneEnter);
  });

  test(tag('two scenes that switch to each other stop with a friendly message'), () => {
    const src = `${w.scene} a {
  ${w.enter} { ${w.switch} b }
}
${w.scene} b {
  ${w.enter} { ${w.switch} a }
}
`;
    const err = errorOf(() => start(src, w.dialect));
    assert.match(err.message, /keep switching/);
  });

  test(tag('after a switch, the rest of the same event is skipped'), () => {
    const src = `${w.let} hits = 0
${w.scene} one {
  ${w.when} ${w.key} "Enter" { ${w.switch} two }
  ${w.when} ${w.key} "Enter" { hits = hits + 100 }
}
${w.scene} two {
  ${w.every} ${w.frame} { hits = hits + 1 }
}
`;
    const made = start(src, w.dialect);
    ticks(made, 1, ['Enter']);
    assert.equal(made.vm.sceneName(), 'two');
    assert.equal(globalsOf(made.vm).hits, 1);
  });

  test(tag('the standard helpers give the expected numbers'), () => {
    const src = `${w.let} a = clamp(15, 0, 10)
${w.let} b = min(3, 7)
${w.let} c = max(3, 7)
${w.let} d = abs(-4)
${w.let} e = distance(0, 0, 3, 4)
${w.let} f = inside(5, 5, 0, 0, 10, 10)
${w.let} g = inside(10, 5, 0, 0, 10, 10)
`;
    const got = globalsOf(start(src, w.dialect).vm);
    assert.deepEqual([got.a, got.b, got.c, got.d, got.e, got.f, got.g], [10, 3, 7, 4, 5, true, false]);
  });

  test(tag('a timer counts down one frame at a time, and is done when it reaches 0'), () => {
    const src = `${w.let} left = -1
${w.let} done = ${w.false}
timerSet("cool", 3)
${w.every} ${w.frame} {
  left = timerLeft("cool")
  done = timerDone("cool")
}
`;
    const made = start(src, w.dialect);
    ticks(made, 3);
    assert.equal(globalsOf(made.vm).left, 1);
    assert.equal(globalsOf(made.vm).done, false);
    ticks(made, 1);
    assert.equal(globalsOf(made.vm).left, 0);
    assert.equal(globalsOf(made.vm).done, true);
  });

  test(tag('a timer that was never set is already done'), () => {
    const src = `${w.let} done = ${w.false}
done = timerDone("never")
`;
    assert.equal(globalsOf(start(src, w.dialect).vm).done, true);
  });

  test(tag('currentScene gives the name of the screen on, from inside the program'), () => {
    const src = `${w.let} seen = ""
${w.scene} a {
  ${w.enter} { seen = currentScene() }
  ${w.when} ${w.key} "Enter" { ${w.switch} b }
}
${w.scene} b {
  ${w.enter} { seen = currentScene() }
}
`;
    const made = start(src, w.dialect);
    assert.equal(globalsOf(made.vm).seen, 'a');
    ticks(made, 1, ['Enter']);
    assert.equal(globalsOf(made.vm).seen, 'b');
  });

  test(tag('a recorded run with scene changes replays to the same state'), () => {
    const first = createGame(screens(w), { dialect: w.dialect, seed: 3 });
    const log = first.game.record();
    first.game.start();
    ticks(first, 4, ['Enter']);
    ticks(first, 2);
    ticks(first, 1, ['Enter']);
    ticks(first, 3);
    const again = replayGame(screens(w), { dialect: w.dialect, seed: 3 }, log);
    assert.equal(again.vm.sceneName(), first.vm.sceneName());
    assert.deepEqual(globalsOf(again.vm), globalsOf(first.vm));
  });
}

test('the English and Roman Urdu screens behave the same on the same keys', () => {
  const run = (w) => {
    const made = start(screens(w), w.dialect);
    ticks(made, 2, ['Enter']);
    ticks(made, 4);
    ticks(made, 1, ['Enter']);
    ticks(made, 2);
    return { scene: made.vm.sceneName(), player: { ...globalsOf(made.vm).player } };
  };
  assert.deepEqual(run(WORDS.en), run(WORDS.ur));
});
