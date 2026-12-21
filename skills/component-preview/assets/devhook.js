// React's own door for tools, the one React DevTools uses: React hands it its renderer when it loads,
// and the renderer can change a mounted component's props in place (overrideProps). The design tab
// uses it to switch a component's props (a button's variant, a field's size) live. It must be in place
// before React loads, so the shell imports this first. The door may already exist (React Refresh in
// the dev server makes one, and so does React DevTools); this wraps it, so the renderer is kept here
// whoever made it. Part of the shell: the same in every project.
const hook = window.__REACT_DEVTOOLS_GLOBAL_HOOK__ ?? (window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
  renderers: new Map(),
  supportsFiber: true,
  isDisabled: false,
  inject(renderer) { const id = this.renderers.size + 1; this.renderers.set(id, renderer); return id; },
  onScheduleFiberRoot() {}, onCommitFiberRoot() {}, onCommitFiberUnmount() {}, onPostCommitFiberRoot() {}, checkDCE() {},
});
const kept = (window.__previewRenderers ??= []);
if (!hook.__previewWrapped) {
  const inject = hook.inject;
  hook.inject = function (renderer) { kept.push(renderer); return inject.apply(this, arguments); };
  hook.__previewWrapped = true;
}

/** The renderer that can change props, in the given window (this page, or the stage's own page). */
export const rendererIn = (win = window) => (win.__previewRenderers ?? []).find((r) => r.overrideProps);
export default hook;
