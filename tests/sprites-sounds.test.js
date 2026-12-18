// Sprites (text grids in the program) and named sound effects. Each check runs in both dialects.
import { test, assert } from './harness.js';
import { createGame, replayGame, globalsOf } from '../src/mirza.js';
import { MgError } from '../src/errors.js';
import { soundNames } from '../src/sounds.js';

const WORDS = {
  en: { let: 'let', every: 'every', dialect: 'en', label: 'English' },
  ur: { let: 'rakho', every: 'har', dialect: 'ur', label: 'Roman Urdu' },
};

// Runs a game. The extra options (like a canvas or a fake audio class) go to the game.
function start(src, dialect, extra = {}) {
  const made = createGame(src, { dialect, seed: 5, ...extra });
  made.game.start();
  return made;
}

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

// A canvas stand-in that records every square drawn, with the color used.
function fakeCanvas() {
  const drawn = [];
  return {
    drawn,
    fillStyle: '',
    fillRect(x, y, w, h) {
      drawn.push({ x, y, w, h, fill: this.fillStyle });
    },
  };
}

// A WebAudio-style context. Every oscillator it makes is added to log, with its start and stop times.
function fakeAudio(log) {
  return class FakeAudio {
    constructor() {
      this.currentTime = 0;
      this.destination = {};
    }

    createOscillator() {
      const osc = {
        type: '',
        frequency: { value: 0 },
        connect() {},
        start(t) {
          osc.startAt = t;
        },
        stop(t) {
          osc.stopAt = t;
        },
      };
      log.push(osc);
      return osc;
    }

    createGain() {
      return { gain: { value: 0 }, connect() {} };
    }
  };
}

const near = (a, b) => Math.abs(a - b) < 1e-9;

for (const w of Object.values(WORDS)) {
  const tag = (name) => `${w.label}: ${name}`;

  test(tag('sprite gives its width and height'), () => {
    const src = `${w.let} s = sprite("ab.\\n.ba", { a: "red", b: "blue" })
${w.let} width = spriteWidth(s)
${w.let} height = spriteHeight(s)
`;
    const got = globalsOf(start(src, w.dialect).vm);
    assert.deepEqual([got.width, got.height], [3, 2]);
  });

  test(tag('tileAt gives the color of one cell, and "" for a dot or outside the grid'), () => {
    const src = `${w.let} s = sprite("ab.\\n.ba", { a: "red", b: "blue" })
${w.let} c1 = tileAt(s, 0, 0)
${w.let} c2 = tileAt(s, 2, 0)
${w.let} c3 = tileAt(s, 1, 1)
${w.let} c4 = tileAt(s, 9, 9)
${w.let} c5 = tileAt(s, -1, 0)
`;
    const got = globalsOf(start(src, w.dialect).vm);
    assert.deepEqual([got.c1, got.c2, got.c3, got.c4, got.c5], ['red', '', 'blue', '', '']);
  });

  test(tag('drawSprite draws one square for each letter, scaled, and skips the dots'), () => {
    const canvas = fakeCanvas();
    const src = `${w.let} s = sprite("a.\\n.a", { a: "red" })
drawSprite(s, 10, 20, 2)
`;
    start(src, w.dialect, { ctx: canvas });
    assert.deepEqual(canvas.drawn, [
      { x: 10, y: 20, w: 2, h: 2, fill: 'red' },
      { x: 12, y: 22, w: 2, h: 2, fill: 'red' },
    ]);
  });

  test(tag('drawSprite with no canvas does nothing, but still checks the sprite number'), () => {
    const src = `${w.let} s = sprite("a", { a: "red" })
drawSprite(s, 0, 0, 1)
`;
    assert.equal(start(src, w.dialect).game.sprites.length, 1);
    const err = errorOf(() => start(`drawSprite(4, 0, 0, 1)\n`, w.dialect));
    assert.match(err.message, /no sprite number 4/);
  });

  test(tag('rows of different widths stop with the row number'), () => {
    const src = `${w.let} x = 1
${w.let} s = sprite("ab\\nc", { a: "red", b: "blue" })
`;
    const err = errorOf(() => start(src, w.dialect));
    assert.match(err.message, /Row 2 of the sprite is 1 letters wide/);
    assert.equal(err.line, 2);
  });

  test(tag('a letter with no color in the record is a friendly error'), () => {
    const err = errorOf(() => start(`${w.let} s = sprite("ab", { a: "red" })\n`, w.dialect));
    assert.match(err.message, /The sprite uses "b"/);
  });

  test(tag('the colors must be a record, and each color must be text'), () => {
    const notRecord = errorOf(() => start(`${w.let} s = sprite("a", "red")\n`, w.dialect));
    assert.match(notRecord.message, /needs a record of colors/);
    const notText = errorOf(() => start(`${w.let} s = sprite("a", { a: 5 })\n`, w.dialect));
    assert.match(notText.message, /must be text/);
  });

  test(tag('drawSprite with a scale under 1 is an error'), () => {
    const src = `${w.let} s = sprite("a", { a: "red" })
drawSprite(s, 0, 0, 0)
`;
    const err = errorOf(() => start(src, w.dialect, { ctx: fakeCanvas() }));
    assert.match(err.message, /scale of 1 or more/);
  });

  test(tag('an unknown sound name is an error, even with no sound support'), () => {
    const err = errorOf(() => start(`sound("nope")\n`, w.dialect));
    assert.match(err.message, /There is no sound named "nope"/);
  });

  test(tag('every built-in sound plays without an error'), () => {
    for (const name of soundNames()) {
      const log = [];
      start(`sound("${name}")\n`, w.dialect, { audioCtor: fakeAudio(log) });
      assert.equal(log.length > 0, true);
    }
  });

  test(tag('a sound plays its tones one after another, with pauses kept'), () => {
    const log = [];
    start(`sound("explode")\n`, w.dialect, { audioCtor: fakeAudio(log) });
    // explode: 120 ms, then a 30 ms pause, then 220 ms. Silence makes no oscillator.
    assert.equal(log.length, 2);
    assert.equal(near(log[0].startAt, 0), true);
    assert.equal(near(log[0].stopAt, 0.12), true);
    assert.equal(near(log[1].startAt, 0.15), true);
    assert.equal(near(log[1].stopAt, 0.37), true);
  });

  test(tag('sound with no sound support runs quietly, and a refusing browser does not stop the game'), () => {
    const quiet = start(`sound("coin")\n${w.let} ok = 1\n`, w.dialect);
    assert.equal(globalsOf(quiet.vm).ok, 1);
    class Refusing {
      constructor() {
        throw new Error('audio is not allowed here');
      }
    }
    const refused = start(`sound("coin")\n${w.let} ok = 2\n`, w.dialect, { audioCtor: Refusing });
    assert.equal(globalsOf(refused.vm).ok, 2);
  });

  test(tag('a sprite and a sound used together replay to the same state'), () => {
    const src = `${w.let} s = sprite("a.\\n.a", { a: "red" })
${w.let} count = 0
${w.every} frame {
  count = count + 1
  sound("click")
}
`;
    const first = createGame(src, { dialect: w.dialect, seed: 2 });
    const log = first.game.record();
    first.game.start();
    for (let i = 0; i < 5; i++) first.game.tick();
    assert.equal(globalsOf(first.vm).count, 5);
    assert.equal(log.length, 5);
    const again = replayGame(src, { dialect: w.dialect, seed: 2 }, log);
    assert.deepEqual(globalsOf(again.vm), globalsOf(first.vm));
    assert.equal(again.game.sprites.length, first.game.sprites.length);
  });
}
