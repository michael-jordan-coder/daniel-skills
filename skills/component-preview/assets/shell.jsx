// The one shell every preview stands in: the component in the middle, its states in a column on the
// right, the background behind it. The same in every project; what belongs to the project is in
// stub.js (its outside world, stubbed) and setup.jsx (its styles, setup calls, store, and the
// providers every component needs). A preview is a `<Name>.preview.jsx` (or `.tsx`) file beside this
// one that exports `source` (the file it previews), `background` (a CSS background: what the app puts
// behind it), `states`, `Stage`, and optionally `store` (the store every state starts from);
// preview.html?p=<Name> shows it, and index.html lists them all.
import "./devhook.js"; // first of all: React finds the door for tools when it loads
import "./stub.js"; // first: the project's globals exist before any of its modules reads them
import * as setup from "./setup.jsx";
import { showState } from "./state.js";
import "./chrome.css";
import "./shell.css";
import { Component, Fragment, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { panel, installTips, panelIcon } from "./chrome.js";
import { Design } from "./design.jsx";

installTips();

// The previews in this folder. Vite has import.meta.glob (compiled away, so it is no value at run
// time); webpack, and Turbopack before Next 16.3, have only require.context, which Vite lacks.
const context = typeof require === "undefined" ? null : require.context("./", false, /\.preview\.[jt]sx$/);
const previews = context
  ? Object.fromEntries(context.keys().filter((k) => k.startsWith("./")).map((k) => [k, async () => context(k)]))
  : { ...import.meta.glob("./*.preview.jsx"), ...import.meta.glob("./*.preview.tsx") };
const name = new URLSearchParams(location.search).get("p");
const load = previews[`./${name}.preview.jsx`] ?? previews[`./${name}.preview.tsx`];

// Puts a state in place before the component mounts: the stubs' answers, localStorage, the store.
// Every state starts from the preview's own `store`, so a state that sets nothing in the store
// never keeps what the state before it set.
function apply(state, base) {
  showState(state);
  for (const [key, value] of Object.entries(state.storage ?? {})) {
    try { localStorage.setItem(key, value); } catch {}
  }
  if (base || state.store) setup.applyStore?.({ ...base, ...state.store });
}

// Steps reach states a component keeps to itself (a popover open, frames being chosen, a search
// typed): after it mounts, the page acts on its real controls, as a person would.
//   ["click", what]        presses it, with the pointer events a finger makes (menus that open on
//                          pointerdown open too)
//   ["type", what, text]   types text into a field
//   ["wait", ms]           waits, for something slow to settle
// `what` is a CSS selector when it starts with ".", "#" or "["; otherwise a control's aria-label or
// text (for "type": a field's aria-label, placeholder or label). Steps look in the whole page, so a
// control a component portals out (a menu, a dialog) is found too.
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const isSelector = (what) => /^[.#[]/.test(what);
async function target(what, kind) {
  for (let i = 0; i < 60; i++) {
    const found = isSelector(what) ? [...document.querySelectorAll(what)].find((el) => !el.closest(".chrome-panel"))
      : kind === "field"
        ? [...document.querySelectorAll("input, textarea, [contenteditable=true]")].find((el) => el.getAttribute("aria-label") === what || el.placeholder === what || el.labels?.[0]?.textContent.trim() === what)
        : [...document.querySelectorAll("button, [role=button], [role=menuitem], [role=tab], a")].find((el) => !el.closest(".chrome-panel") && (el.getAttribute("aria-label") === what || el.textContent.trim() === what));
    if (found) return found;
    await wait(100);
  }
  throw new Error(`The step could not find ${isSelector(what) ? `the element "${what}"` : `a ${kind === "field" ? "field" : "control"} named "${what}" (a name that is not a selector must match an aria-label or the text exactly)`}.`);
}
function press(el) {
  const at = el.getBoundingClientRect();
  const point = { bubbles: true, cancelable: true, view: window, button: 0, clientX: at.left + at.width / 2, clientY: at.top + at.height / 2 };
  el.dispatchEvent(new PointerEvent("pointerdown", { ...point, pointerType: "mouse", isPrimary: true }));
  el.dispatchEvent(new MouseEvent("mousedown", point));
  el.dispatchEvent(new PointerEvent("pointerup", { ...point, pointerType: "mouse", isPrimary: true }));
  el.dispatchEvent(new MouseEvent("mouseup", point));
  el.click();
}
function type(el, text) {
  el.focus();
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  if (el.isContentEditable) el.textContent = text;
  else Object.getOwnPropertyDescriptor(proto, "value").set.call(el, text);
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
}
function Steps({ state, children }) {
  const root = useRef(null);
  useEffect(() => {
    let live = true;
    // While steps run, <html data-steps> says so (the sweep script waits for it to go).
    (async () => {
      if (!state.steps) return;
      document.documentElement.dataset.steps = "running";
      await wait(600);
      for (const [action, what, text] of state.steps) {
        if (!live) return;
        if (action === "click") press(await target(what, "control"));
        else if (action === "type") type(await target(what, "field"), text);
        else if (action === "wait") await wait(what);
        else throw new Error(`"${action}" is not a step: use click, type or wait.`);
        await wait(400);
      }
    })().catch((error) => console.error(`[preview] ${state.name}: ${error.message}`)).finally(() => { if (live) delete document.documentElement.dataset.steps; });
    return () => { live = false; };
  }, []);
  return <div ref={root} style={{ display: "contents" }}>{children}</div>;
}

// The color behind the component: one color picker at the top of the states panel. Until a color
// is picked it shows what the app puts behind this component (the preview's `background`); a
// picked color holds across previews, in this browser.
// One picked color for light and one for dark: switching the theme switches to that theme's color
// (or, if none was picked for it, to what the app puts behind the component in that theme).
const effectiveTheme = () => themeMode ?? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
const colorKey = () => `previews-background-color-${effectiveTheme()}`;
const readColor = () => { try { return localStorage.getItem(colorKey()); } catch { return null; } };
const toHex = (rgb) => "#" + (rgb.match(/\d+/g) ?? [0, 0, 0]).slice(0, 3).map((n) => Number(n).toString(16).padStart(2, "0")).join("");

// The hex follows what the background resolves to now, so a state that changes the theme (and with it
// the app's tokens) shows its own color.
function BackgroundPicker({ own, shown, theme }) {
  const [color, setColor] = useState(readColor);
  useEffect(() => { setColor(readColor()); }, [theme]);
  const [ownHex, setOwnHex] = useState("#ffffff");
  useEffect(() => {
    document.body.style.background = color ?? own;
    if (color) return;
    const read = () => setOwnHex(toHex(getComputedStyle(document.body).backgroundColor));
    read();
    const timer = setTimeout(read, 300);
    return () => clearTimeout(timer);
  }, [color, own, shown, theme]);
  const pick = (value) => { setColor(value); try { localStorage.setItem(colorKey(), value); } catch {} };
  return (
    <label className="chrome-icon chrome-color" data-chrome-tip="Background color" aria-label="Background color">
      <span className="chrome-dot" style={{ background: color ?? ownHex }} />
      <span className="chrome-hex">{(color ?? ownHex).toUpperCase()}</span>
      <input type="color" value={color ?? ownHex} onChange={(e) => pick(e.target.value)} />
    </label>
  );
}

// The frame's background: what stands behind the component inside the width frame, the viewer's to
// pick, one for light and one for dark like the stage's; until picked, the stage's background.
const frameKey = () => `previews-frame-color-${effectiveTheme()}`;
const readFrame = () => { try { return localStorage.getItem(frameKey()); } catch { return null; } };
function FramePicker({ theme }) {
  const [color, setColor] = useState(readFrame);
  useEffect(() => { setColor(readFrame()); }, [theme]);
  const pick = (value) => { setColor(value); try { localStorage.setItem(frameKey(), value); } catch {} };
  return (
    <label className="chrome-icon chrome-color" data-chrome-tip="Frame background" aria-label="Frame background">
      <span className="chrome-frame-dot" style={{ background: color ?? "transparent" }} />
      <input type="color" value={color ?? "#ffffff"} onChange={(e) => pick(e.target.value)} />
    </label>
  );
}

// A state whose component throws shows its error on the stage, and the other states keep working
// (without this, one broken state takes the whole page down with it).
class Guard extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  render() {
    if (!this.state.error) return this.props.children;
    return <pre className="preview-error">{String(this.state.error?.stack ?? this.state.error)}</pre>;
  }
}

// The project's providers (router, theme, toasts), around every component: setup.jsx's Wrapper.
const Wrapper = setup.Wrapper ?? Fragment;
const key = (state) => state.key ?? state.name;
const read = (name) => { try { return localStorage.getItem(name); } catch { return null; } };
const write = (name, value) => { try { value == null ? localStorage.removeItem(name) : localStorage.setItem(name, value); } catch {} };

// The theme: light or dark, whatever the system is. Most apps follow the system through
// `prefers-color-scheme`, which a page cannot set, so the shell rewrites those media rules in the
// app's own stylesheets to hold or never hold (and keeps the original text to put back). An app that
// switches its theme some other way (a class, an attribute, its store) does it in setup.jsx's
// `applyTheme(mode)`. The chrome's own rules are left alone.
const originalMedia = new WeakMap();
const always = "(min-width: 0px)", never_ = "(max-width: 0.01px)";
function rewrite(rules, mode) {
  for (const rule of rules) {
    if (rule instanceof CSSMediaRule && !rule.cssText.includes("chrome-")) {
      if (!originalMedia.has(rule)) originalMedia.set(rule, rule.media.mediaText);
      const text = originalMedia.get(rule);
      if (/prefers-color-scheme/.test(text)) {
        rule.media.mediaText = mode ? text.replace(/\(\s*prefers-color-scheme:\s*(dark|light)\s*\)/g, (_, scheme) => (scheme === mode ? always : never_)) : text;
      }
    }
    if (rule.cssRules) rewrite(rule.cssRules, mode);
  }
}
let themeMode = read("previews-theme");
function applyTheme(mode) {
  themeMode = mode;
  for (const sheet of document.styleSheets) { try { rewrite(sheet.cssRules, mode); } catch {} }
  document.documentElement.style.colorScheme = mode ?? "";
  setup.applyTheme?.(mode ?? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
}
// The dev server adds and replaces stylesheets as files change; each new one follows the theme too.
new MutationObserver(() => { if (themeMode) applyTheme(themeMode); }).observe(document.head, { childList: true, subtree: true, characterData: true });
// A theme picked in one page holds in the other (the stage's own page when it has a width).
addEventListener("storage", (e) => { if (e.key === "previews-theme") applyTheme(e.newValue); });
const hasThemes = () => Boolean(setup.applyTheme) || [...document.styleSheets].some((sheet) => {
  try { return [...sheet.cssRules].some(function has(rule) { return (rule instanceof CSSMediaRule && /prefers-color-scheme/.test(originalMedia.get(rule) ?? rule.media.mediaText) && !rule.cssText.includes("chrome-")) || [...(rule.cssRules ?? [])].some(has); }); } catch { return false; }
});

const chevron = { __html: `<svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 3.75 5 6.25l2.5-2.5"/></svg>` };
const listIcon = { __html: `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" aria-hidden="true"><path d="M5.5 4h8M5.5 8h8M5.5 12h8M2.5 4h.01M2.5 8h.01M2.5 12h.01"/></svg>` };
const designIcon = { __html: `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" aria-hidden="true"><path d="M3 4.5h6M12 4.5h1M3 11.5h1M7 11.5h6"/><circle cx="10.5" cy="4.5" r="1.5"/><circle cx="5.5" cy="11.5" r="1.5"/></svg>` };
const moon = { __html: `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round" aria-hidden="true"><path d="M8 2a4 4 0 0 0 6 6A6 6 0 1 1 8 2z"/></svg>` };
const sun = { __html: `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" aria-hidden="true"><circle cx="8" cy="8" r="3"/><path d="M8 1.5v1.2M8 13.3v1.2M1.5 8h1.2M13.3 8h1.2M3.4 3.4l.85.85M11.75 11.75l.85.85M3.4 12.6l.85-.85M11.75 4.25l.85-.85"/></svg>` };

function ThemeToggle({ onChange }) {
  const system = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  const [mode, setMode] = useState(themeMode);
  const now = mode ?? system;
  const flip = () => {
    const next = now === "dark" ? "light" : "dark";
    write("previews-theme", next);
    applyTheme(next);
    setMode(next);
    onChange(next);
  };
  const tip = now === "dark" ? "Light theme" : "Dark theme";
  return <button className="chrome-icon" data-chrome-tip={tip} aria-label={tip} onClick={flip} dangerouslySetInnerHTML={now === "dark" ? sun : moon} />;
}

// The width the component stands in. With no width it takes the whole stage, on this page. With one,
// it stands in a page of its own of that width (preview.html?only), so the app's media queries see
// that width as the window's, as they would on a phone; a width wider than the stage is scaled down
// to fit. The handles at its sides drag it (from the middle, so it stays centered), a double-click on
// them gives it the whole stage again, and the widths above it are the common ones.
const presets = [375, 768, 1280];
function Viewport({ shownKey, children }) {
  const [width, setWidth] = useState(() => Number(read("previews-width")) || null);
  const [room, setRoom] = useState({ width: 0, height: 0 });
  const stage = useRef(null);
  useEffect(() => {
    const measure = new ResizeObserver(([entry]) => setRoom({ width: entry.contentRect.width - 48, height: entry.contentRect.height - 56 }));
    const r = stage.current.getBoundingClientRect();
    setRoom({ width: r.width - 48, height: r.height - 56 });
    measure.observe(stage.current);
    return () => measure.disconnect();
  }, []);
  const pick = (w) => { setWidth(w); write("previews-width", w ? String(w) : null); };
  const drag = (side) => (down) => {
    if (down.button !== 0) return;
    down.preventDefault();
    const start = { x: down.clientX, width: width ?? room.width };
    document.documentElement.classList.add("previews-resizing");
    let last = start.width;
    // The frame grows from its middle, so a side moves half the change; a frame drawn smaller than it
    // is (scale) moves by its own pixels, not the screen's.
    const startScale = width && room.width > 0 ? Math.min(1, room.width / width) : 1;
    const move = (e) => {
      const dx = (e.clientX - start.x) * (side === "right" ? 2 : -2) / startScale;
      last = Math.round(Math.min(2560, Math.max(240, start.width + dx)));
      setWidth(last);
    };
    const up = () => {
      removeEventListener("mousemove", move);
      removeEventListener("mouseup", up);
      document.documentElement.classList.remove("previews-resizing");
      pick(last);
    };
    addEventListener("mousemove", move);
    addEventListener("mouseup", up);
  };
  const scale = width && room.width > 0 ? Math.min(1, room.width / width) : 1;
  const shownWidth = width ? width * scale : room.width;
  const src = `${location.pathname}?p=${encodeURIComponent(name)}&only#${encodeURIComponent(shownKey)}`;
  return (
    <div ref={stage} className="preview-stage">
      <div className="preview-widths">
        {presets.map((w, i) => (
          <Fragment key={w}>
            {i > 0 && <span className="preview-rule" />}
            <button className={width === w ? "on" : ""} data-chrome-tip={width === w ? "Whole stage" : `${w} wide`} aria-label={`${w} wide`} onClick={() => pick(width === w ? null : w)}>{w}</button>
          </Fragment>
        ))}
      </div>
      <div className={`preview-viewport${width ? " sized" : ""}`} style={{ width: shownWidth || undefined }}>
        {width ? (
          <>
            <span className="preview-width">{width}{scale < 1 ? ` · ${Math.round(scale * 100)}%` : ""}</span>
            <div className="preview-frame"><iframe title="Stage" src={src} style={{ width, height: room.height / scale, transform: `scale(${scale})` }} /></div>
          </>
        ) : children}
        <span className="preview-handle left" data-chrome-tip="Drag to change the width, double-click for the whole stage" onMouseDown={drag("left")} onDoubleClick={() => pick(null)} />
        <span className="preview-handle right" data-chrome-tip="Drag to change the width, double-click for the whole stage" onMouseDown={drag("right")} onDoubleClick={() => pick(null)} />
      </div>
    </div>
  );
}

// The stage's own page, for a width (preview.html?p=<Name>&only#<state>): only the component, in the
// state named after the #, on the same background. The page around it switches the state by the #.
function Only({ states, Stage, background, base }) {
  const find = () => states.find((state) => key(state) === decodeURIComponent(location.hash.slice(1))) ?? states[0];
  const [shown, setShown] = useState(find);
  useEffect(() => {
    const paint = () => { document.body.style.background = readFrame() ?? readColor() ?? background; };
    paint();
    const onHash = () => { const state = find(); apply(state, base); setShown(state); };
    const onStorage = (e) => { if (e.key?.startsWith("previews-background-color") || e.key?.startsWith("previews-frame-color") || e.key === "previews-theme") requestAnimationFrame(paint); };
    addEventListener("hashchange", onHash);
    addEventListener("storage", onStorage);
    return () => { removeEventListener("hashchange", onHash); removeEventListener("storage", onStorage); };
  }, []);
  return <div className="preview-viewport"><Guard key={key(shown)}><Steps state={shown}><Wrapper><Stage state={shown} /></Wrapper></Steps></Guard></div>;
}

function Page({ states, Stage, background, base, sourceFile }) {
  const [shown, setShown] = useState(states[0]);
  const [theme, setTheme] = useState(themeMode);
  // The right panel has two tabs: the states, and the design of the element chosen on the stage.
  const [tab, setTab] = useState("states");
  const show = (state) => { apply(state, base); setShown(state); };
  // The column of states is the chrome's panel (chrome.js): it hides, comes back and resizes.
  const handle = useRef(null), hide = useRef(null), reveal = useRef(null);
  useEffect(() => panel({ key: "states", side: "right", handle: handle.current, hide: hide.current, show: reveal.current, initial: 200 }), []);
  const icon = { __html: panelIcon("right") };
  // Groups fold from their heading; which are folded is kept per preview, in this browser.
  const [folded, setFolded] = useState(() => { try { return JSON.parse(read(`previews-folded-${name}`)) ?? []; } catch { return []; } });
  const fold = (group) => setFolded((now) => {
    const next = now.includes(group) ? now.filter((g) => g !== group) : [...now, group];
    write(`previews-folded-${name}`, JSON.stringify(next));
    return next;
  });
  let lastGroup;
  return (
    <main>
      <Viewport shownKey={key(shown)}>
        <Guard key={key(shown)}><Steps state={shown}><Wrapper><Stage state={shown} /></Wrapper></Steps></Guard>
      </Viewport>
      <aside className="chrome-panel right">
        <div className="chrome-head">
          <button className={`chrome-icon${tab === "states" ? " sel" : ""}`} data-chrome-tip="States" aria-label="States" onClick={() => setTab("states")} dangerouslySetInnerHTML={listIcon} />
          <button className={`chrome-icon${tab === "design" ? " sel" : ""}`} data-chrome-tip="Design" aria-label="Design" onClick={() => setTab("design")} dangerouslySetInnerHTML={designIcon} />
          <span className="chrome-grow" />
          <span id="design-actions-slot" hidden={tab !== "design"} />
          <button ref={hide} className="chrome-icon" data-chrome-tip="Hide Panel" aria-label="Hide Panel" dangerouslySetInnerHTML={icon} />
        </div>
        <div className="chrome-head" hidden={tab !== "states"}>
          <BackgroundPicker own={background} shown={shown} theme={theme} />
          {hasThemes() && <ThemeToggle onChange={setTheme} />}
          <FramePicker theme={theme} />
        </div>
        <Design active={tab === "design"} source={sourceFile} stateName={shown.name} shownKey={key(shown)} states={states.map((st) => ({ key: key(st), name: st.name, group: st.group }))} onShow={(k) => show(states.find((st) => key(st) === k))} />
        <nav className="chrome-list" hidden={tab !== "states"}>
          {states.flatMap((state) => {
            const closed = state.group && folded.includes(state.group);
            const label = state.group && state.group !== lastGroup
              ? [<button key={`g:${state.group}`} className={`chrome-group${closed ? " closed" : ""}`} aria-expanded={!closed} onClick={() => fold(state.group)}>
                  <span className="chrome-chevron" dangerouslySetInnerHTML={chevron} />{state.group}
                </button>]
              : [];
            lastGroup = state.group;
            // A folded group hides its states, all but the one shown.
            if (closed && state !== shown) return label;
            return [...label, <button key={key(state)} className={state === shown ? "on" : ""} onClick={() => show(state)}>{state.name}</button>];
          })}
        </nav>
        <div ref={handle} className="chrome-handle" data-chrome-tip="Drag to resize, double-click to reset" />
      </aside>
      <button ref={reveal} className="chrome-icon chrome-show right" data-chrome-tip="Show Panel" aria-label="Show Panel" dangerouslySetInnerHTML={icon} />
    </main>
  );
}

const root = createRoot(document.getElementById("root"));
if (!load) {
  root.render(<p className="preview-missing">No preview named “{name}”. Open /previews/ for the list.</p>);
} else {
  const { states, Stage, background = "#ffffff", source, store: base } = await load();
  // What Stage and setup's Wrapper put around the component is the preview's, not the app's: the
  // design tab skips it, so choosing starts at the component's root.
  for (const part of [Stage, setup.Wrapper]) if (typeof part === "function") part.previewScaffold = true;
  document.title = source?.split("/").pop() ?? name;
  if (themeMode) applyTheme(themeMode);
  if (new URLSearchParams(location.search).has("only")) {
    document.documentElement.classList.add("preview-only");
    const asked = decodeURIComponent(location.hash.slice(1));
    apply(states.find((state) => key(state) === asked) ?? states[0], base);
    root.render(<Only states={states} Stage={Stage} background={background} base={base} />);
  } else {
    apply(states[0], base);
    root.render(<Page states={states} Stage={Stage} background={background} base={base} sourceFile={source} />);
  }
}
