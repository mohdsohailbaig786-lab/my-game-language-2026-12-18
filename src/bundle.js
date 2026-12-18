// Joins Mirza's ES module files into one classic script for a single-file page. Each file becomes
// a function that returns the names it exports, and files are put in the order they import each
// other. Only the import form used in this project is supported: import { a, b as c } from './x.js';
// Anything else throws, so nothing is silently left out.

const IMPORT_LINE = /^import\b.*$/gm;
const IMPORT_RE = /^import\s*\{([^}]*)\}\s*from\s*'\.\/([^']+)';\s*$/;
const EXPORT_DECL = /^export\s+(?:async\s+)?(?:function\*?|class|const|let|var)\s+([A-Za-z_$][\w$]*)/gm;
const EXPORT_KEYWORD = /^export\s+(?=(?:async\s+)?(?:function\*?|class|const|let|var)\s)/gm;

const ident = (name) => name.replace(/\W/g, '_');

function importsOf(name, text) {
  const out = [];
  for (const line of text.match(IMPORT_LINE) || []) {
    const m = IMPORT_RE.exec(line);
    if (!m) throw new Error(`bundle: unsupported import in ${name}: ${line}`);
    out.push({ names: m[1], from: m[2] });
  }
  return out;
}

function moduleFunction(name, text) {
  const decls = [];
  const body = text.replace(IMPORT_LINE, (line) => {
    const m = IMPORT_RE.exec(line);
    const names = m[1]
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((n) => n.replace(/^(\w+)\s+as\s+(\w+)$/, '$1: $2'));
    decls.push(`const { ${names.join(', ')} } = M_${ident(m[2])};`);
    return '';
  });
  const exported = [];
  for (const m of body.matchAll(EXPORT_DECL)) exported.push(m[1]);
  const stripped = body.replace(EXPORT_KEYWORD, '');
  if (/^export\s/m.test(stripped)) throw new Error(`bundle: unsupported export form in ${name}`);
  return `const M_${ident(name)} = (function () {\n${decls.join('\n')}\n${stripped}\nreturn { ${exported.join(', ')} };\n})();`;
}

// files: { 'ops.js': source text, ... }. Returns one script text with no imports or exports.
export function bundleModules(files) {
  const order = [];
  const seen = new Set();
  const visit = (name) => {
    if (seen.has(name)) return;
    seen.add(name);
    if (files[name] === undefined) throw new Error(`bundle: missing module ${name}`);
    for (const imp of importsOf(name, files[name])) visit(imp.from);
    order.push(name);
  };
  for (const name of Object.keys(files)) visit(name);
  return order.map((name) => moduleFunction(name, files[name])).join('\n');
}
