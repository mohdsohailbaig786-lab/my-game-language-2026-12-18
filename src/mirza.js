// Mirza: the front door of the language. Text goes in, a checked program comes out,
// and the game runs it. To rename the language, change LANGUAGE_NAME here only.

import { lex } from './lexer.js';
import { parse } from './parser.js';
import { resolve } from './resolver.js';
import { compile } from './compiler.js';
import { VM } from './vm.js';
import { Game, BUILTINS } from './game.js';
import { MgError } from './errors.js';

export const LANGUAGE_NAME = 'Mirza';

const EXTENSIONS = { '.mg': 'en', '.mgur': 'ur' };

export function dialectFor(filename = '') {
  const i = filename.lastIndexOf('.');
  const ext = i < 0 ? '' : filename.slice(i).toLowerCase();
  return EXTENSIONS[ext] || 'en';
}

export function compileSource(src, { dialect = 'en' } = {}) {
  try {
    const tokens = lex(src, dialect);
    const ast = parse(tokens);
    const res = resolve(ast, BUILTINS);
    const prog = compile(ast, res);
    prog.dialect = dialect;
    return prog;
  } catch (err) {
    if (err instanceof MgError && !err.lang) err.lang = dialect;
    throw err;
  }
}

// Returns friendly text only. Errors and warnings always come with a line when known.
export function check(src, opts = {}) {
  try {
    const prog = compileSource(src, opts);
    return {
      ok: true,
      errors: [],
      warnings: prog.warnings.map((w) => `${opts.dialect === 'ur' ? (w.ur || w.message) : w.message} (line ${w.line})`),
    };
  } catch (err) {
    if (err instanceof MgError) return { ok: false, errors: [err.format()], warnings: [] };
    throw err;
  }
}

export function createGame(src, { dialect = 'en', ...gameOpts } = {}) {
  const program = compileSource(src, { dialect });
  const game = new Game(gameOpts);
  const vm = new VM(program, game);
  game.attach(vm);
  return { program, game, vm };
}

export function globalsOf(vm) {
  const out = {};
  vm.p.globalNames.forEach((name, i) => {
    out[name] = vm.globals[i];
  });
  return out;
}

// Rebuilds a run from a recorded input log. The result must match the original run.
export function replayGame(src, opts, log) {
  const made = createGame(src, opts);
  made.game.start();
  made.game.replay(log);
  return made;
}
