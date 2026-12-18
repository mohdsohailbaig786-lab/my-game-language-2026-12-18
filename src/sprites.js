// Sprites: small pictures written as text in the program. Each letter is a color from the
// color record, and a dot is see-through. No image files are needed.

import { MgError } from './errors.js';
import { isRecord, show } from './ops.js';

export const MAX_SIDE = 64;
export const MAX_SPRITES = 500;
export const MAX_FRAMES = 16;

// A blank line separates the pictures (frames) of one animated sprite.
const BLANK_LINE = /\n\s*\n/;

function checkPalette(palette, name) {
  if (!isRecord(palette)) {
    throw new MgError(`"${name}" needs a record of colors for value 2, like { a: "red" }, but got ${show(palette)}`);
  }
}

// Turns one grid like "ab.\n.ba" into rows of colors. A dot becomes null (see-through).
function buildFrame(grid, palette) {
  const rows = grid.replace(/\r/g, '').split('\n');
  if (rows.length > 1 && rows[rows.length - 1] === '') rows.pop();
  if (rows[0] === '') {
    throw new MgError('"sprite" needs at least one row of letters, with rows separated by a new line');
  }
  const width = [...rows[0]].length;
  if (rows.length > MAX_SIDE || width > MAX_SIDE) {
    throw new MgError(`A sprite can be at most ${MAX_SIDE} by ${MAX_SIDE} letters, but this one is ${width} by ${rows.length}`);
  }
  const cells = rows.map((row, r) => {
    const chars = [...row];
    if (chars.length !== width) {
      throw new MgError(`Row ${r + 1} of the sprite is ${chars.length} letters wide, but row 1 is ${width}`);
    }
    return chars.map((ch) => {
      if (ch === '.') return null;
      if (!Object.prototype.hasOwnProperty.call(palette, ch)) {
        throw new MgError(`The sprite uses "${ch}", but the color record has no field "${ch}"`);
      }
      const color = palette[ch];
      if (typeof color !== 'string') {
        throw new MgError(`The color for "${ch}" must be text, like "red"`);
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
    throw new MgError('"sprite" makes one picture. For more than one frame, use "animSprite" and put a blank line between the pictures');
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
    throw new MgError('"animSprite" needs at least two pictures, with a blank line between them. For one picture use "sprite"');
  }
  if (parts.length > MAX_FRAMES) {
    throw new MgError(`An animated sprite can have at most ${MAX_FRAMES} frames, but this one has ${parts.length}`);
  }
  const frames = parts.map((part) => buildFrame(part, palette));
  const { width, height } = frames[0];
  frames.forEach((f, i) => {
    if (f.width !== width || f.height !== height) {
      throw new MgError(`Frame ${i + 1} of the sprite is ${f.width} by ${f.height} letters, but frame 1 is ${width} by ${height}`);
    }
  });
  return { width, height, cells: frames[0].cells, frames: frames.map((f) => f.cells) };
}
