// Animated sprites: animSprite makes several pictures, drawFrame shows one, and animFrame picks
// the picture from the frame count. Each check runs in both dialects.
import { test, assert } from './harness.js';
import { createGame, replayGame } from '../src/mirza.js';
import { MgError } from '../src/errors.js';

const WORDS = {
  en: { dialect: 'en', let: 'let', every: 'every', print: 'print', label: 'English' },
  ur: { dialect: 'ur', let: 'rakho', every: 'har', print: 'likho', label: 'Roman Urdu' },
};

// A canvas stand-in that records each square with its color.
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

// Two 2 by 2 pictures: frame 1 is red on the left, frame 2 is blue on the left.
const TWO = 'a.\\n.a\\n\\nb.\\n.b';

for (const w of Object.values(WORDS)) {
  const tag = (name) => `${w.label}: ${name}`;

  test(tag('animSprite makes a sprite with every picture counted'), () => {
    const src = `${w.let} s = animSprite("${TWO}", { a: "red", b: "blue" })
${w.let} n = spriteFrames(s)
`;
    const made = createGame(src, { dialect: w.dialect, seed: 1 });
    made.game.start();
    assert.equal(made.game.sprites[0].frames.length, 2);
    assert.equal(made.game.sprites[0].width, 2);
    assert.equal(made.game.sprites[0].height, 2);
  });

  test(tag('drawFrame draws the picture you ask for, and the number wraps around'), () => {
    const canvas = fakeCanvas();
    const src = `${w.let} s = animSprite("${TWO}", { a: "red", b: "blue" })
drawFrame(s, 0, 0, 0, 1)
drawFrame(s, 1, 10, 0, 1)
drawFrame(s, 2, 20, 0, 1)
drawFrame(s, -1, 30, 0, 1)
`;
    const made = createGame(src, { dialect: w.dialect, seed: 1, ctx: canvas });
    made.game.start();
    made.game.tick();
    // Each picture has two squares: calls 1 and 3 draw red, calls 2 and 4 draw blue.
    assert.deepEqual(canvas.drawn.map((d) => d.fill), ['red', 'red', 'blue', 'blue', 'red', 'red', 'blue', 'blue']);
  });

  test(tag('animFrame moves to the next picture every gap of frames, and goes round'), () => {
    const src = `${w.let} s = animSprite("${TWO}", { a: "red", b: "blue" })
${w.every} frame {
  ${w.print}(frameCount())
  ${w.print}(animFrame(s, 2))
}
`;
    const out = [];
    const made = createGame(src, { dialect: w.dialect, seed: 1, onPrint: (l) => out.push(l) });
    made.game.start();
    for (let i = 0; i < 9; i++) made.game.tick();
    for (let i = 0; i < out.length; i += 2) {
      const frame = Number(out[i]);
      assert.equal(Number(out[i + 1]), Math.floor(frame / 2) % 2, `frame ${frame}`);
    }
    // Both pictures appear over the run.
    const shown = new Set(out.filter((_, i) => i % 2 === 1));
    assert.equal(shown.size, 2);
  });

  test(tag('animFrame with a gap under 1 is a friendly error'), () => {
    const err = errorOf(() => createGame(`${w.let} s = animSprite("${TWO}", { a: "red", b: "blue" })
${w.print}(animFrame(s, 0))
`, { dialect: w.dialect, seed: 1 }).game.start());
    assert.match(err.message, /"animFrame" needs a gap of 1 or more/);
  });

  test(tag('sprite with blank-line pictures points to animSprite'), () => {
    const err = errorOf(() => createGame(`${w.let} s = sprite("${TWO}", { a: "red", b: "blue" })\n`, { dialect: w.dialect, seed: 1 }).game.start());
    assert.match(err.message, /use "animSprite"/);
  });

  test(tag('animSprite with one picture points to sprite'), () => {
    const err = errorOf(() => createGame(`${w.let} s = animSprite("a.\\n.a", { a: "red" })\n`, { dialect: w.dialect, seed: 1 }).game.start());
    assert.match(err.message, /needs at least two pictures/);
  });

  test(tag('pictures of different sizes stop with the frame number'), () => {
    const err = errorOf(() => createGame(`${w.let} s = animSprite("a.\\n.a\\n\\nb.", { a: "red", b: "blue" })\n`, { dialect: w.dialect, seed: 1 }).game.start());
    assert.match(err.message, /Frame 2 of the sprite is 2 by 1/);
  });

  test(tag('more than 16 frames is an error'), () => {
    const many = Array.from({ length: 17 }, () => 'a').join('\\n\\n');
    const err = errorOf(() => createGame(`${w.let} s = animSprite("${many}", { a: "red" })\n`, { dialect: w.dialect, seed: 1 }).game.start());
    assert.match(err.message, /at most 16 frames, but this one has 17/);
  });

  test(tag('drawSprite and tileAt use the first picture of an animated sprite'), () => {
    const canvas = fakeCanvas();
    const src = `${w.let} s = animSprite("${TWO}", { a: "red", b: "blue" })
drawSprite(s, 0, 0, 1)
${w.let} c = tileAt(s, 0, 0)
`;
    const made = createGame(src, { dialect: w.dialect, seed: 1, ctx: canvas });
    made.game.start();
    assert.deepEqual(canvas.drawn.map((d) => d.fill), ['red', 'red']);
    assert.equal(made.game.sprites[0].cells[0][0], 'red');
  });

  test(tag('an animation replays the same way'), () => {
    const src = `${w.let} s = animSprite("${TWO}", { a: "red", b: "blue" })
${w.every} frame {
  ${w.print}(animFrame(s, 3))
}
`;
    const first = [];
    const made = createGame(src, { dialect: w.dialect, seed: 4, onPrint: (l) => first.push(l) });
    const log = made.game.record();
    made.game.start();
    for (let i = 0; i < 12; i++) made.game.tick();
    const again = [];
    replayGame(src, { dialect: w.dialect, seed: 4, onPrint: (l) => again.push(l) }, log);
    assert.ok(first.length > 0);
    assert.deepEqual(again, first);
  });
}
