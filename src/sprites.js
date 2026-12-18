// Sprites: small pictures written as text in the program. Each letter is a color from the
// color record, and a dot is see-through. No image files are needed.

import { MgError } from './errors.js';
import { isRecord, show } from './ops.js';

export const MAX_SIDE = 64;
export const MAX_SPRITES = 500;

// Turns a grid like "ab.\n.ba" and a record like { a: "red", b: "blue" } into rows of colors.
// A dot becomes null (see-through).
export function buildSprite(grid, palette) {
  if (!isRecord(palette)) {
    throw new MgError(`"sprite" needs a record of colors for value 2, like { a: "red" }, but got ${show(palette)}`);
  }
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
