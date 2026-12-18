// Sprites: small pictures written as text in the program. Each letter is a color from the
// color record, and a dot is see-through. No image files are needed.

import { MgError } from './errors.js';
import { isRecord, show, showUr } from './ops.js';

export const MAX_SIDE = 64;
export const MAX_SPRITES = 500;
export const MAX_FRAMES = 16;

// A blank line separates the pictures (frames) of one animated sprite.
const BLANK_LINE = /\n\s*\n/;

function checkPalette(palette, name) {
  if (!isRecord(palette)) {
    throw new MgError({ en: `"${name}" needs a record of colors for value 2, like { a: "red" }, but got ${show(palette)}`, ur: `"${name}" ko value 2 mein rang ka record chahiye, jaise { a: "red" }, lekin ${showUr(palette)} mila` });
  }
}

// Turns one grid like "ab.\n.ba" into rows of colors. A dot becomes null (see-through).
function buildFrame(grid, palette) {
  const rows = grid.replace(/\r/g, '').split('\n');
  if (rows.length > 1 && rows[rows.length - 1] === '') rows.pop();
  if (rows[0] === '') {
    throw new MgError({ en: '"sprite" needs at least one row of letters, with rows separated by a new line', ur: '"sprite" ko kam se kam ek row ke akshar chahiye, rows ke beech nayi line ke saath' });
  }
  const width = [...rows[0]].length;
  if (rows.length > MAX_SIDE || width > MAX_SIDE) {
    throw new MgError({ en: `A sprite can be at most ${MAX_SIDE} by ${MAX_SIDE} letters, but this one is ${width} by ${rows.length}`, ur: `Sprite zyada se zyada ${MAX_SIDE} by ${MAX_SIDE} akshar ka ho sakta hai, lekin ye ${width} by ${rows.length} hai` });
  }
  const cells = rows.map((row, r) => {
    const chars = [...row];
    if (chars.length !== width) {
      throw new MgError({ en: `Row ${r + 1} of the sprite is ${chars.length} letters wide, but row 1 is ${width}`, ur: `Sprite ki row ${r + 1} ${chars.length} akshar chaudi hai, lekin row 1 ${width} akshar ki hai` });
    }
    return chars.map((ch) => {
      if (ch === '.') return null;
      if (!Object.prototype.hasOwnProperty.call(palette, ch)) {
        throw new MgError({ en: `The sprite uses "${ch}", but the color record has no field "${ch}"`, ur: `Sprite mein "${ch}" use hua hai, lekin rang ke record mein field "${ch}" nahi hai` });
      }
      const color = palette[ch];
      if (typeof color !== 'string') {
        throw new MgError({ en: `The color for "${ch}" must be text, like "red"`, ur: `"${ch}" ka rang text mein hona chahiye, jaise "red"` });
      }
      return color;
    });
  });
  return { width, height: rows.length, cells };
}

// One picture. Its shape is { width, height, cells, frames }, where frames has one entry.
export function buildSprite(grid, palette) {
  checkPalette(palette, 'sprite');
  if (BLANK_LINE.test(grid.replace(/\r/g, ''))) {
    throw new MgError({ en: '"sprite" makes one picture. For more than one frame, use "animSprite" and put a blank line between the pictures', ur: '"sprite" ek hi tasveer banata hai. Ek se zyada frames ke liye "animSprite" use karein, aur tasveeron ke beech khali line rakhein' });
  }
  const frame = buildFrame(grid, palette);
  return { width: frame.width, height: frame.height, cells: frame.cells, frames: [frame.cells] };
}

// Several pictures of the same size, one after another with a blank line between them.
// The first picture is also used by drawSprite and tileAt.
export function buildAnimation(grid, palette) {
  checkPalette(palette, 'animSprite');
  const parts = grid.replace(/\r/g, '').split(BLANK_LINE);
  if (parts.length < 2) {
    throw new MgError({ en: '"animSprite" needs at least two pictures, with a blank line between them. For one picture use "sprite"', ur: '"animSprite" ko kam se kam do tasveeren chahiye, beech mein khali line ke saath. Ek tasveer ke liye "sprite" use karein' });
  }
  if (parts.length > MAX_FRAMES) {
    throw new MgError({ en: `An animated sprite can have at most ${MAX_FRAMES} frames, but this one has ${parts.length}`, ur: `Animated sprite mein zyada se zyada ${MAX_FRAMES} frames ho sakte hain, lekin is mein ${parts.length} hain` });
  }
  const frames = parts.map((part) => buildFrame(part, palette));
  const { width, height } = frames[0];
  frames.forEach((f, i) => {
    if (f.width !== width || f.height !== height) {
      throw new MgError({ en: `Frame ${i + 1} of the sprite is ${f.width} by ${f.height} letters, but frame 1 is ${width} by ${height}`, ur: `Sprite ka frame ${i + 1} ${f.width} by ${f.height} akshar ka hai, lekin frame 1 ${width} by ${height} ka hai` });
    }
  });
  return { width, height, cells: frames[0].cells, frames: frames.map((f) => f.cells) };
}
