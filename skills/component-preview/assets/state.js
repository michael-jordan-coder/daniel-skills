// The state shown now, for the project's stubs (stub.js) to answer from, and helpers they share.
// Part of the shell: the same in every project.
export const noop = () => {};
/** A promise that never settles: for calls the app makes on its own, so no late answer overwrites the state. */
export const never = () => new Promise(() => {});

let current = {};
export const shownState = () => current;
export const showState = (state) => { current = state; };

/**
 * What the shown state answers for a route (the part before "?"): its `api[route]`. "never" never
 * settles, an Error fails, a function is called with the method; nothing set answers `fallback`.
 */
export async function answer(route, method, fallback = []) {
  const value = current.api?.[route.split("?")[0]];
  if (value === "never") return never();
  if (value instanceof Error) throw value;
  if (typeof value === "function") return value(method);
  return value ?? fallback;
}
