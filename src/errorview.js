// Turns an error from the checker or the game into the parts the playground shows:
// the message, where it is (line and column), the source line itself, and a caret under the column.
// Pure functions only, so Node can test them. The page sets these parts with textContent, never HTML.

// Labels for the location line. Roman Urdu programs get Roman Urdu labels.
const LABELS = {
  en: { line: 'Line', column: 'column', hint: 'Did you mean', tail: '?' },
  ur: { line: 'Qatar', column: 'column', hint: 'Kya aap ka matlab', tail: ' tha?' },
};

// The message without the "(line N, column M)" tail that MgError.format() adds.
function messageOf(err, lang) {
  const useUr = lang === 'ur' && err.ur;
  return useUr ? err.ur : err.message;
}

// Builds a caret line that lines up under the column even when the source line has tabs.
export function caretFor(sourceLine, col) {
  let pad = '';
  const stop = Math.max(0, col - 1);
  for (let i = 0; i < stop; i++) {
    pad += sourceLine[i] === '\t' ? '\t' : ' ';
  }
  return `${pad}^`;
}

// describeError(err, { source, dialect }) -> { message, where, hint, sourceLine, caret, line, col }
// where is "" when the error has no position. sourceLine and caret are "" when the line is not in the source.
export function describeError(err, { source = '', dialect = 'en' } = {}) {
  const lang = dialect === 'ur' ? 'ur' : 'en';
  if (!err || typeof err.message !== 'string' || err.name !== 'MgError') {
    return { message: 'Something went wrong.', where: '', hint: '', sourceLine: '', caret: '', line: 0, col: 0 };
  }
  const labels = LABELS[lang];
  const line = err.line || 0;
  const col = err.col || 0;
  const lines = source.split('\n');
  const sourceLine = line > 0 && line <= lines.length ? lines[line - 1] : '';
  let where = '';
  if (line > 0) {
    where = `${labels.line} ${line}`;
    if (col > 0) where += `, ${labels.column} ${col}`;
  }
  const hint = err.hint ? `${labels.hint} "${err.hint}"${labels.tail}` : '';
  return {
    message: messageOf(err, lang),
    where,
    hint,
    sourceLine,
    caret: sourceLine && col > 0 ? caretFor(sourceLine, col) : '',
    line,
    col,
  };
}

// Plain text version of the same parts, one per line. Used by tests and by any page without room for the caret.
export function errorText(view) {
  const parts = [view.message];
  if (view.where) parts.push(`(${view.where})`);
  if (view.hint) parts.push(view.hint);
  return parts.join(' ');
}
