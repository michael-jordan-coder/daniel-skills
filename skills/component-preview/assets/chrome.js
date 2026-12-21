// The previews' own chrome, shared by the index (its sidebar of previews) and the shell (its column
// of states): a panel that hides and comes back, and resizes from its inner edge; its width and
// whether it is hidden are kept in this browser. And a tooltip of its own, after a second of hover,
// on [data-chrome-tip], so it never depends on the app's.

const read = (key, fallback) => { try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; } };
const write = (key, value) => { try { localStorage.setItem(key, value); } catch {} };

/**
 * `side` is where the panel stands ("left" or "right"); its width goes to the CSS variable `--<key>-w`
 * on <html>, and `<key>-hidden` is a class there while it is hidden, so the page's CSS lays out the rest.
 */
export function panel({ key, side, handle, hide, show, min = 160, max = 520, initial = 200 }) {
  const root = document.documentElement;
  const clamp = (w) => Math.min(max, Math.max(min, w));
  let width = clamp(Number(read(`previews-${key}-width`, initial)) || initial);
  const setWidth = (w) => { width = clamp(w); root.style.setProperty(`--${key}-w`, `${width}px`); };
  const setHidden = (hidden) => { root.classList.toggle(`${key}-hidden`, hidden); write(`previews-${key}-hidden`, hidden ? "1" : "0"); };
  setWidth(width);
  setHidden(read(`previews-${key}-hidden`, "0") === "1");
  hide.addEventListener("click", () => setHidden(true));
  show.addEventListener("click", () => setHidden(false));
  // A drag on the inner edge resizes; a double-click there puts the width back.
  handle.addEventListener("mousedown", (down) => {
    if (down.button !== 0) return;
    down.preventDefault();
    const start = { x: down.clientX, width };
    root.classList.add("previews-resizing");
    const move = (e) => setWidth(start.width + (side === "left" ? e.clientX - start.x : start.x - e.clientX));
    const up = () => {
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
      root.classList.remove("previews-resizing");
      write(`previews-${key}-width`, String(width));
    };
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
  });
  handle.addEventListener("dblclick", () => { setWidth(initial); write(`previews-${key}-width`, String(initial)); });
}

/** The chrome's tooltip: the name of a control, after a second over it. */
export function installTips() {
  if (document.querySelector(".chrome-tip")) return;
  const tip = Object.assign(document.createElement("div"), { className: "chrome-tip" });
  document.body.append(tip);
  let timer = 0;
  document.addEventListener("mouseover", (e) => {
    const el = e.target.closest?.("[data-chrome-tip]");
    clearTimeout(timer);
    tip.classList.remove("on");
    if (!el) return;
    timer = setTimeout(() => {
      tip.textContent = el.dataset.chromeTip;
      const r = el.getBoundingClientRect();
      tip.style.top = `${r.bottom + 6}px`;
      tip.style.left = `${Math.min(window.innerWidth - tip.offsetWidth - 8, Math.max(8, r.left + r.width / 2 - tip.offsetWidth / 2))}px`;
      tip.classList.add("on");
    }, 1000);
  });
  document.addEventListener("mousedown", () => { clearTimeout(timer); tip.classList.remove("on"); });
}

// The panel icon: a window with its left or right column marked.
export const panelIcon = (side) => `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true"><rect x="1.5" y="2.5" width="13" height="11" rx="2"/><path d="${side === "left" ? "M6 2.5v11" : "M10 2.5v11"}"/></svg>`;
