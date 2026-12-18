// Friendly errors that always carry a line and column when the source has one.

// A message is English text, or { en, ur } when it also has a Roman Urdu version.
// lang is set when the program is compiled or run ("ur" for .mgur, else "en").
export class MgError extends Error {
  constructor(message, { line = 0, col = 0, hint = null } = {}) {
    const en = typeof message === 'string' ? message : message.en;
    super(en);
    this.name = 'MgError';
    this.ur = typeof message === 'string' ? null : (message.ur || null);
    this.line = line;
    this.col = col;
    this.hint = hint;
    this.lang = null;
  }

  format(lang = this.lang) {
    const useUr = lang === 'ur' && this.ur !== null;
    let text = useUr ? this.ur : this.message;
    if (this.line) text += ` (line ${this.line}${this.col ? `, column ${this.col}` : ''})`;
    if (this.hint) text += useUr ? `\nKya aap ka matlab "${this.hint}" tha?` : `\nDid you mean "${this.hint}"?`;
    return text;
  }
}

// Returns the closest candidate when it is close enough to be a typo, else null.
export function suggest(word, candidates) {
  let best = null;
  let bestDistance = Infinity;
  for (const c of candidates) {
    if (c === word) continue;
    const d = distance(word, c);
    if (d < bestDistance) {
      bestDistance = d;
      best = c;
    }
  }
  const limit = Math.max(1, Math.floor(word.length / 3));
  return best !== null && bestDistance <= limit ? best : null;
}

// Edit distance where swapping two neighbouring letters counts as one change ("scroe" -> "score").
function distance(a, b) {
  const d = [];
  for (let i = 0; i <= a.length; i++) {
    d.push(new Array(b.length + 1).fill(0));
    d[i][0] = i;
  }
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[a.length][b.length];
}
