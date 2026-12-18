// Turns the JavaScript made by jsbackend.js into a backend object with the same shape as the VM:
// { p, globals, sceneName(), runMain(), event(kind, key) }. This file has no imports, so it can be
// copied into a single-file page as it is.
// deps = { O, getField, setField, MgError } (from ops.js and errors.js). host = the Game.
export function loadJs(source, deps, host) {
  const build = new Function(`${source}\nreturn build;`)();
  return build(deps, host);
}
