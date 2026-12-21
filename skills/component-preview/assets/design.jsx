// The design tab of the states panel: choose an element on the stage and change its spacing,
// radius, fill and type from the app's own tokens, live, then hand the changes to the agent.
// Nothing here writes code: a change is a CSS rule this page adds over the app's styles, and "copy"
// puts a precise list of the changes on the clipboard for the agent to write in the code the way
// the code already does it. Part of the shell: the same in every project.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { rendererIn } from "./devhook.js";

// An element still on a page that is still shown (the stage's own page goes when the width does).
const alive = (el) => Boolean(el?.isConnected && el.ownerDocument.defaultView);

// The documents the component can be in: this page, and the stage's own page when it has a width.
const stageDocs = () => [document, document.querySelector(".preview-frame iframe")?.contentDocument].filter(Boolean);
const inChrome = (el) => el.closest?.(".chrome-panel, .chrome-show, .preview-widths, .preview-handle, .preview-width, .chrome-tip, .design-overlay");
const inStage = (el) => el.closest?.(".preview-viewport");

// What the overlay calls an element: its component's name when it is that component's outermost
// element (from React's own bookkeeping), else its first class, else its tag.
function nameOf(el) {
  const fiberKey = Object.keys(el).find((k) => k.startsWith("__reactFiber$"));
  const fallback = el.classList[0] ?? el.tagName.toLowerCase();
  let fiber = fiberKey && el[fiberKey]?.return;
  while (fiber && typeof fiber.type !== "function") {
    if (typeof fiber.type === "string") return fallback;
    fiber = fiber.return;
  }
  return fiber ? fiber.type.displayName || fiber.type.name || fallback : fallback;
}

// Choosing works as in Figma: a click chooses the outermost element under the pointer, or, once
// something is chosen, the element at its level; a double-click goes one level in; Esc goes one
// level out (and from the outermost, lets go). Elements with no box of their own are skipped, and so
// is the preview's own scaffolding, so the outermost is the component's root.
// Scaffolding: an element whose nearest component is the preview's Stage or setup's Wrapper (the
// shell marks them). Function, class, forwardRef and memo components all count as nearest.
const COMPONENT_TAGS = new Set([0, 1, 11, 14, 15]);
function scaffolding(el) {
  let fiber = fiberOf(el)?.return;
  while (fiber && !COMPONENT_TAGS.has(fiber.tag)) fiber = fiber.return;
  return Boolean(fiber?.type?.previewScaffold);
}
function chainOf(target) {
  const chain = [];
  for (let n = target; n && !n.classList?.contains("preview-viewport"); n = n.parentElement) {
    const r = n.getBoundingClientRect?.();
    if (r && (r.width || r.height) && !scaffolding(n)) chain.unshift(n);
  }
  return chain;
}
function pickAt(target, chosen, deeper) {
  const chain = chainOf(target);
  if (!chain.length) return null;
  const at = chosen ? chain.indexOf(chosen) : -1;
  if (deeper) return at >= 0 ? chain[Math.min(at + 1, chain.length - 1)] : chain[0];
  if (at >= 0) return chosen;
  if (chosen?.isConnected) return chain[Math.min(chainOf(chosen).length - 1, chain.length - 1)];
  return chain[0];
}

// A selector for the element from the stage down, so a change still finds it after the state changes.
function pathOf(el) {
  const parts = [];
  for (let node = el; node && !node.classList?.contains("preview-viewport"); node = node.parentElement) {
    if (!node.parentElement) return null;
    const index = [...node.parentElement.children].indexOf(node) + 1;
    parts.unshift(`${node.tagName.toLowerCase()}:nth-child(${index})`);
  }
  return `.preview-viewport > ${parts.join(" > ")}`;
}
const describe = (el) => {
  const text = el.textContent.trim().replace(/\s+/g, " ");
  return `<${el.tagName.toLowerCase()}${el.className && typeof el.className === "string" ? ` class="${el.className}"` : ""}>${text ? ` "${text.slice(0, 48)}${text.length > 48 ? "…" : ""}"` : ""}`;
};

// The chosen element's component, the nearest one around it, and the props a designer switches:
// text, numbers and switches, not handlers, children or styling plumbing. A prop the code gives a
// default to shows even when this instance does not set it.
const fiberOf = (el) => { const k = Object.keys(el).find((x) => x.startsWith("__reactFiber$")); return k && el[k]; };
// React keeps two copies of each component (the one on screen and the one it works on); the DOM
// may point at either, so the props are read from the one on screen.
function onScreen(fiber) {
  if (!fiber) return fiber;
  let top = fiber;
  while (top.return) top = top.return;
  const current = top.stateNode?.current;
  if (!current) return fiber;
  // Find this component in the tree on screen, whichever copy it is there.
  const stack = [current];
  while (stack.length) {
    const f = stack.pop();
    if (f === fiber || f === fiber.alternate) return f;
    if (f.sibling) stack.push(f.sibling);
    if (f.child) stack.push(f.child);
  }
  return fiber;
}
function componentOf(el) {
  let fiber = fiberOf(el);
  while (fiber && typeof fiber.type !== "function") fiber = fiber.return;
  return onScreen(fiber);
}
const SKIP = /^(children|className|style|key|ref|id|role|tabIndex|title|href|src|alt|name|value|defaultValue|placeholder|htmlFor|type|data-|aria-|on[A-Z])/;
function defaultsIn(code) {
  const params = code.match(/^[^(]*\(\s*\{([^}]*)\}/)?.[1] ?? "";
  return Object.fromEntries([...params.matchAll(/(\w+)\s*=\s*(?:"([^"]*)"|'([^']*)'|(true|false)|(-?\d+(?:\.\d+)?))/g)]
    .map(([, n, a, b, bool, num]) => [n, bool ? bool === "true" : num != null ? Number(num) : a ?? b]));
}
// The values a string prop can take: the code's own (compared against, a key of a map read with it,
// a case of a switch on it), and what other instances of the component on the page use.
function valuesFor(fiber, prop, now) {
  const code = String(fiber.type);
  const found = new Set([now]);
  const esc = prop.replace(/[$]/g, "\\$");
  for (const re of [
    new RegExp(`\\b${esc}\\s*[!=]==?\\s*["']([\\w-]+)["']`, "g"),
    new RegExp(`["']([\\w-]+)["']\\s*[!=]==?\\s*\\b${esc}\\b`, "g"),
  ]) for (const m of code.matchAll(re)) found.add(m[1]);
  const map = code.match(new RegExp(`\\{([^{}]*)\\}\\s*\\[\\s*${esc}\\s*\\]`));
  if (map) for (const m of map[1].matchAll(/["']?([\w-]+)["']?\s*:/g)) found.add(m[1]);
  const sw = code.match(new RegExp(`switch\\s*\\(\\s*${esc}\\s*\\)\\s*\\{([\\s\\S]*?)\\n\\s*\\}`));
  if (sw) for (const m of sw[1].matchAll(/case\s*["']([\w-]+)["']/g)) found.add(m[1]);
  let root = fiber; while (root.return) root = root.return;
  const walk = (f) => { for (let n = f; n; n = n.sibling) { if (n.type === fiber.type && typeof n.memoizedProps?.[prop] === "string") found.add(n.memoizedProps[prop]); if (n.child) walk(n.child); } };
  walk(root.child);
  return [...found].filter((v) => v !== undefined && v !== "");
}
// A prop the code reads as a switch (on ? …, on && …, !on) and no instance sets is a switch, off.
function switchesIn(code) {
  const params = code.match(/^[^(]*\(\s*\{([^}]*)\}/)?.[1] ?? "";
  const names = [...params.matchAll(/(?:^|,)\s*(\w+)\s*(?=,|$)/g)].map((m) => m[1]);
  return Object.fromEntries(names.filter((n) => new RegExp(`\\b${n}\\s*(\\?|&&|\\|\\|)|!${n}\\b|\\b${n}=\\{${n}\\}`).test(code)).map((n) => [n, false]));
}
function propsOfComponent(fiber) {
  const given = fiber.memoizedProps ?? {};
  const code = String(fiber.type);
  const all = { ...switchesIn(code), ...defaultsIn(code), ...given };
  return Object.entries(all)
    .filter(([n, v]) => !SKIP.test(n) && ["string", "boolean", "number"].includes(typeof v))
    .map(([n, v]) => ({ name: n, value: v, type: typeof v, options: typeof v === "string" ? valuesFor(fiber, n, v) : [] }));
}

// The app's tokens: the custom properties its stylesheets set on :root, resolved as they are now.
function readTokens(doc) {
  const names = new Set();
  const walk = (rules) => { for (const r of rules) { if (r.selectorText?.split(",").some((s) => s.trim() === ":root")) for (const p of r.style) if (p.startsWith("--")) names.add(p); if (r.cssRules) walk(r.cssRules); } };
  for (const sheet of doc.styleSheets) { try { walk(sheet.cssRules); } catch {} }
  const root = doc.defaultView.getComputedStyle(doc.documentElement);
  const probe = doc.createElement("i");
  probe.style.cssText = "position:absolute;visibility:hidden";
  doc.body.append(probe);
  const tokens = { color: [], radius: [], text: [], space: [] };
  for (const name of names) {
    const raw = root.getPropertyValue(name).trim();
    if (!raw) continue;
    const px = /^-?\d*\.?\d+px$/.test(raw) ? parseFloat(raw) : null;
    if (px != null) {
      if (/radius/.test(name)) tokens.radius.push({ name, value: px });
      else if (/^--(text|font-size|fs)-/.test(name)) tokens.text.push({ name, value: px });
      else if (/space|gap|pad|spacing|gutter/.test(name)) tokens.space.push({ name, value: px });
    } else if (CSS.supports("color", raw) || /^(rgb|hsl|#|oklch|color\()/.test(raw)) {
      probe.style.color = `var(${name})`;
      tokens.color.push({ name, value: doc.defaultView.getComputedStyle(probe).color });
    }
  }
  probe.remove();
  for (const list of Object.values(tokens)) list.sort((a, b) => (typeof a.value === "number" ? a.value - b.value : 0));
  return tokens;
}
const toHex = (rgb) => {
  const [r, g, b, a = 1] = (rgb.match(/[\d.]+/g) ?? []).map(Number);
  const hex = [r, g, b].map((n) => Math.round(n).toString(16).padStart(2, "0")).join("").toUpperCase();
  return a < 1 ? `${hex} ${Math.round(a * 100)}%` : hex;
};
const scale = (from, to, step) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);

// Size as Figma has it: each side Fixed (a number), Hug (as big as its content) or Fill (as big as
// the room its parent gives). CSS says these in several ways, so the mode is read from what the
// element does (does it grow in its parent's row, does it match its parent, does it match its
// content), and written back the way CSS says it in that parent.
const px = (v) => parseFloat(v) || 0;
function layoutParent(el) {
  let p = el.parentElement;
  while (p && p.ownerDocument.defaultView.getComputedStyle(p).display === "contents") p = p.parentElement;
  return p;
}
function sizingOf(el) {
  const win = el.ownerDocument.defaultView, cs = win.getComputedStyle(el);
  const p = layoutParent(el), ps = p && win.getComputedStyle(p);
  const flex = Boolean(ps && /flex/.test(ps.display)), row = flex && !/column/.test(ps.flexDirection);
  const r = el.getBoundingClientRect(), pr = p ? p.getBoundingClientRect() : r;
  const roomW = pr.width - px(ps?.paddingLeft) - px(ps?.paddingRight) - px(ps?.borderLeftWidth) - px(ps?.borderRightWidth);
  const roomH = pr.height - px(ps?.paddingTop) - px(ps?.paddingBottom) - px(ps?.borderTopWidth) - px(ps?.borderBottomWidth);
  // How big the element would be around its content alone.
  const measure = (decls, side) => {
    const before = decls.map(([k]) => [k, el.style.getPropertyValue(k), el.style.getPropertyPriority(k)]);
    for (const [k, v] of decls) el.style.setProperty(k, v, "important");
    const size = el.getBoundingClientRect()[side];
    for (const [k, v, pri] of before) v ? el.style.setProperty(k, v, pri) : el.style.removeProperty(k);
    return size;
  };
  const hugW = measure([["width", "max-content"], ["flex", "none"], ["align-self", "flex-start"]], "width");
  const hugH = measure([["height", "auto"], ["flex", "none"], ["align-self", "flex-start"]], "height");
  const stretches = (a) => a === "stretch" || (a === "auto" && /stretch|normal/.test(ps?.alignItems ?? ""));
  const near = (a, b) => Math.abs(a - b) < 1;
  const w = (row && px(cs.flexGrow) > 0) || (!row && near(r.width, roomW) && !near(r.width, hugW)) ? "fill" : near(r.width, hugW) ? "hug" : "fixed";
  const h = (flex && !row && px(cs.flexGrow) > 0) || (row && stretches(cs.alignSelf) && near(r.height, roomH) && !near(r.height, hugH)) ? "fill" : near(r.height, hugH) ? "hug" : "fixed";
  const notStretch = ps && /stretch|normal/.test(ps.alignItems) ? "flex-start" : ps?.alignItems ?? "flex-start";
  return { w, h, width: Math.round(r.width), height: Math.round(r.height), flex, row, notStretch };
}
function sizeDecls(axis, mode, value, sz) {
  const main = axis === "w" ? sz.row : sz.flex && !sz.row; // the parent's running direction
  const cross = sz.flex && !main;
  const [dim, min] = axis === "w" ? ["width", "min-width"] : ["height", "min-height"];
  if (mode === "fixed") return [[dim, `${value}px`], ...(main ? [["flex", "none"]] : [])];
  if (mode === "hug") return [[dim, axis === "w" ? "fit-content" : "auto"], ...(main ? [["flex", "none"]] : []), ...(cross ? [["align-self", sz.notStretch]] : [])];
  return main ? [["flex", "1 1 0"], [min, "0"], [dim, "auto"]] : cross ? [["align-self", "stretch"], [dim, "auto"]] : [[dim, "100%"]];
}
const MODES = { fixed: "Fixed", hug: "Hug", fill: "Fill" };

// The properties shown for an element, as its computed style has them now.
function propertiesOf(el) {
  const cs = el.ownerDocument.defaultView.getComputedStyle(el);
  const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
  const flex = /flex|grid/.test(cs.display);
  const fill = cs.backgroundColor;
  const sections = [];
  const layout = [
    { key: "padding-block", label: "Padding top and bottom", icon: "padv", kind: "space", value: parseFloat(cs.paddingTop), props: ["padding-top", "padding-bottom"] },
    { key: "padding-inline", label: "Padding left and right", icon: "padh", kind: "space", value: parseFloat(cs.paddingLeft), props: ["padding-left", "padding-right"] },
  ];
  if (flex) layout.push({ key: "gap", label: "Gap", icon: "gap", kind: "space", value: parseFloat(cs.rowGap) || 0, props: ["gap"] });
  // How a flex or grid element lines up its children, as Figma's alignment box: which way they run,
  // and where they sit across and along it.
  const side = (v) => (/center/.test(v) ? "center" : /end|right|bottom/.test(v) ? "end" : "start");
  const grid = cs.display.includes("grid");
  const column = /column/.test(cs.flexDirection);
  const flow = !flex ? null : grid
    ? { grid, h: side(cs.justifyItems === "normal" ? cs.justifyContent : cs.justifyItems), v: side(cs.alignItems === "normal" ? cs.alignContent : cs.alignItems) }
    : { grid, direction: column ? "column" : "row", h: side(column ? cs.alignItems : cs.justifyContent), v: side(column ? cs.justifyContent : cs.alignItems) };
  sections.push({ title: "Layout", rows: layout, flow, size: sizingOf(el) });
  const appearance = [{ key: "radius", label: "Radius", icon: "radius", kind: "radius", value: parseFloat(cs.borderTopLeftRadius) || 0, props: ["border-radius"] }];
  sections.push({ title: "Appearance", rows: appearance });
  if (fill !== "rgba(0, 0, 0, 0)" && fill !== "transparent") sections.push({ title: "Fill", rows: [{ key: "fill", label: "Fill", icon: "fill", kind: "color", value: fill, props: ["background-color"] }] });
  const textAlign = /center/.test(cs.textAlign) ? "center" : /right|end/.test(cs.textAlign) ? "end" : "start";
  if (hasText) sections.push({ title: "Text", textAlign, rows: [
    { key: "font-size", label: "Size", icon: "type", kind: "text", value: parseFloat(cs.fontSize), props: ["font-size"] },
    { key: "font-weight", label: "Weight", icon: "weight", kind: "weight", value: Number(cs.fontWeight), props: ["font-weight"] },
    { key: "color", label: "Color", icon: "fill", kind: "color", value: cs.color, props: ["color"] },
  ] });
  return sections;
}

// The options a property offers: the app's tokens of its kind, or, where the app has none, a plain scale.
function optionsFor(row, tokens) {
  const named = (list) => list.map((t) => ({ label: t.name.slice(2), value: t.value, css: `var(${t.name})`, token: t.name }));
  const plain = (list, unit = "px") => list.map((v) => ({ label: String(v), value: v, css: `${v}${unit}` }));
  if (row.kind === "color") return named(tokens.color);
  if (row.kind === "radius") return tokens.radius.length ? named(tokens.radius) : plain([0, 2, 4, 6, 8, 10, 12, 16, 999]);
  if (row.kind === "text") return tokens.text.length ? named(tokens.text) : plain([11, 12, 13, 14, 15, 16, 18, 20, 24, 28, 32]);
  if (row.kind === "space") return tokens.space.length ? named(tokens.space) : plain(scale(0, 48, 4));
  if (row.kind === "weight") return [400, 500, 600, 700].map((v) => ({ label: String(v), value: v, css: String(v) }));
  return [];
}
const same = (a, b) => (typeof a === "number" ? Math.abs(a - b) < 0.5 : a === b);
const shown = (row, tokens) => {
  const match = optionsFor(row, tokens).find((o) => o.token && same(o.value, row.value));
  if (match) return { token: match.label };
  return { text: row.kind === "color" ? toHex(row.value) : String(Math.round(row.value)) };
};

const ICONS = {
  row: '<path d="M2.5 8h10M10 5.5 12.5 8 10 10.5"/>',
  column: '<path d="M8 2.5v10M5.5 10 8 12.5 10.5 10"/>',
  textStart: '<path d="M2.5 4h11M2.5 8h7M2.5 12h9"/>',
  textCenter: '<path d="M2.5 4h11M4.5 8h7M3.5 12h9"/>',
  textEnd: '<path d="M2.5 4h11M6.5 8h7M4.5 12h9"/>',
  padv: '<path d="M3 2.5h10M3 13.5h10"/><rect x="5" y="5.5" width="6" height="5" rx="1"/>',
  padh: '<path d="M2.5 3v10M13.5 3v10"/><rect x="5.5" y="5" width="5" height="6" rx="1"/>',
  gap: '<path d="M3 2.5h10M3 13.5h10M8 5.5v5M6.5 7 8 5.5 9.5 7M6.5 9 8 10.5 9.5 9"/>',
  radius: '<path d="M3 13.5V8a5 5 0 0 1 5-5h5.5"/>',
  fill: '<circle cx="8" cy="8" r="5.5"/><path d="M8 2.5a5.5 5.5 0 0 1 0 11z" fill="currentColor"/>',
  type: '<path d="M3.5 4.5V3h9v1.5M8 3v10M6 13h4"/>',
  weight: '<path d="M5 3h4a2.5 2.5 0 0 1 0 5H5zM5 8h4.5a2.5 2.5 0 0 1 0 5H5z"/>',
  copy: '<rect x="5.5" y="5.5" width="8" height="8" rx="1.5"/><path d="M10.5 5.5V3.5a1 1 0 0 0-1-1h-6a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2"/>',
  check: '<path d="M3.5 8.5 6.5 11.5 12.5 4.5"/>',
  undo: '<path d="M5 9.5 2 6.5l3-3"/><path d="M2 6.5h7.5a4 4 0 0 1 0 8H7"/>',
  chev: '<path d="M5.5 6.5 8 9l2.5-2.5"/>',
};
const Icon = ({ name }) => <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICONS[name] }} />;

// The rules the changes make, in every stage document.
function writeRules(changes) {
  const css = changes.map((c) => `${c.path} { ${(c.decls ?? c.props.map((p) => [p, c.css])).map(([p, v]) => `${p}: ${v} !important`).join("; ")}; }`).join("\n");
  for (const doc of stageDocs()) {
    let style = doc.getElementById("preview-design");
    if (!style) { style = doc.createElement("style"); style.id = "preview-design"; doc.head.append(style); }
    style.textContent = css;
  }
}

// The overlay on the stage: the element under the pointer, and the chosen one with its name and size.
function useOverlay(active, chosen, setChosen) {
  const [hover, setHover] = useState(null);
  const chosenRef = useRef(chosen);
  chosenRef.current = chosen;
  // A state switch mounts the component again; the chosen element is found again by its place.
  const where = useRef(null);
  if (alive(chosen)) where.current = { doc: chosen.ownerDocument, path: pathOf(chosen), lost: 0 };
  useEffect(() => {
    if (!active) { setHover(null); return; }
    const attached = new Set();
    const onMove = (e) => {
      if (!inStage(e.target) || inChrome(e.target)) { setHover(null); return; }
      const now = chosenRef.current;
      // Cmd (Ctrl) goes straight to the deepest element under the pointer, as in Figma.
      if (e.metaKey || e.ctrlKey) { setHover(chainOf(e.target).at(-1) ?? null); return; }
      setHover(now?.contains(e.target) && now !== e.target ? pickAt(e.target, now, true) : pickAt(e.target, now, false));
    };
    const onDown = (e) => {
      if (!inStage(e.target) || inChrome(e.target)) return;
      e.preventDefault(); e.stopPropagation();
    };
    const onClick = (e) => {
      if (!inStage(e.target) || inChrome(e.target)) return;
      e.preventDefault(); e.stopPropagation();
      setChosen(e.metaKey || e.ctrlKey ? chainOf(e.target).at(-1) ?? null : pickAt(e.target, chosenRef.current, false));
    };
    const onDouble = (e) => {
      if (!inStage(e.target) || inChrome(e.target)) return;
      e.preventDefault(); e.stopPropagation();
      setChosen(pickAt(e.target, chosenRef.current, true));
    };
    const onKey = (e) => {
      // Enter goes a level in, to the first child with a box of its own.
      if (e.key === "Enter" && chosenRef.current && !e.target.closest?.("input, textarea, button")) {
        const child = [...chosenRef.current.querySelectorAll("*")].find((n) => chainOf(n).at(-2) === chosenRef.current && chainOf(n).at(-1) === n);
        if (child) { e.preventDefault(); setChosen(child); }
        return;
      }
      if (e.key !== "Escape" || !chosenRef.current) return;
      // An open list closes first (the panel handles that).
      if (document.querySelector(".design-menu")) return;
      const chain = chainOf(chosenRef.current);
      setChosen(chain.length > 1 ? chain[chain.length - 2] : null);
    };
    const attach = () => {
      for (const doc of stageDocs()) {
        if (attached.has(doc)) continue;
        attached.add(doc);
        doc.addEventListener("mousemove", onMove, true);
        for (const type of ["pointerdown", "mousedown", "pointerup", "mouseup"]) doc.addEventListener(type, onDown, true);
        doc.addEventListener("click", onClick, true);
        doc.addEventListener("dblclick", onDouble, true);
        doc.addEventListener("keydown", onKey, true);
      }
    };
    attach();
    const timer = setInterval(attach, 500);
    return () => {
      clearInterval(timer);
      for (const doc of attached) {
        doc.removeEventListener("mousemove", onMove, true);
        for (const type of ["pointerdown", "mousedown", "pointerup", "mouseup"]) doc.removeEventListener(type, onDown, true);
        doc.removeEventListener("click", onClick, true);
        doc.removeEventListener("dblclick", onDouble, true);
        doc.removeEventListener("keydown", onKey, true);
      }
    };
  }, [active]);

  // Drawn in the element's own document, following it every frame (it can move as the state changes).
  useEffect(() => {
    if (!active) return;
    let frame;
    const boxes = new Map();
    const box = (doc, id) => {
      let el = doc.getElementById(id);
      if (!el) { el = doc.createElement("div"); el.id = id; el.className = "design-overlay"; doc.body.append(el); boxes.set(el, doc); }
      return el;
    };
    const draw = () => {
      for (const doc of stageDocs()) for (const id of ["design-hover", "design-chosen"]) { const el = doc.getElementById(id); if (el) el.hidden = true; }
      if (chosen && !alive(chosen)) {
        const again = where.current && stageDocs().map((d) => d.querySelector(where.current.path)).find(Boolean);
        if (again) { setChosen(again); return; }
        if (!where.current) { setChosen(null); return; }
        where.current.lost ||= performance.now();
        if (performance.now() - where.current.lost > 2000) { setChosen(null); return; }
        frame = requestAnimationFrame(draw);
        return;
      }
      for (const [el, id] of [[hover !== chosen ? hover : null, "design-hover"], [chosen, "design-chosen"]]) {
        if (!el || !alive(el)) continue;
        const r = el.getBoundingClientRect();
        const o = box(el.ownerDocument, id);
        o.hidden = false;
        Object.assign(o.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, borderRadius: el.ownerDocument.defaultView.getComputedStyle(el).borderRadius });
        if (id === "design-chosen") o.innerHTML = `<span class="design-name">${nameOf(el)}</span><span class="design-size">${Math.round(r.width)} × ${Math.round(r.height)}</span>`;
      }
      frame = requestAnimationFrame(draw);
    };
    draw();
    return () => { cancelAnimationFrame(frame); for (const doc of stageDocs()) for (const id of ["design-hover", "design-chosen"]) doc.getElementById(id)?.remove(); };
  }, [active, hover, chosen]);
}

export function Design({ active, source, stateName, states = [], shownKey, onShow }) {
  const [chosen, setChosen] = useState(null);
  const [changes, setChanges] = useState([]);
  const [open, setOpen] = useState(null);
  // The undo and copy icons sit in the panel's head (shell.jsx keeps a place for them).
  const [slot, setSlot] = useState(null);
  useEffect(() => { setSlot(document.getElementById("design-actions-slot")); }, []);
  const [copied, setCopied] = useState(false);
  const [, redraw] = useState(0);
  useOverlay(active, chosen, setChosen);
  // A prop change lives in the mounted component, so a new state (a new mount) gets it again.
  const [propChanges, setPropChanges] = useState([]);
  // A prop change goes to the component itself; it is found again by the element it was chosen on
  // only when the component was mounted again (a new state), since its own elements can change shape.
  const setProp = (target, name, value) => {
    const fiber = target.fiber ?? componentOf(target);
    const win = target.win ?? target.ownerDocument.defaultView;
    const renderer = rendererIn(win);
    if (!fiber || !renderer) return false;
    renderer.overrideProps(fiber, [name], value);
    return true;
  };
  const mounted = (fiber) => { for (let f = fiber; f; f = f.return) if (f.tag === 3) return true; return false; };
  const reach = (c) => (c.fiber && (mounted(c.fiber) || mounted(c.fiber.alternate)) ? c : stageDocs().map((d) => d.querySelector(c.path)).find(Boolean));
  useEffect(() => {
    if (!chosen?.isConnected) return;
    const path = pathOf(chosen);
    for (const c of propChanges) if (c.path === path && componentOf(chosen)?.memoizedProps?.[c.prop] !== c.value) setProp(chosen, c.prop, c.value);
  }, [chosen]);
  // After the rules change, read the element again so the panel shows what it is now.
  useEffect(() => { writeRules(changes); redraw((n) => n + 1); }, [changes]);
  useEffect(() => { setOpen(null); }, [chosen]);
  // The stage's own page appears and goes as the width changes; it gets the rules too.
  useEffect(() => { const t = setInterval(() => writeRules(changes), 1000); return () => clearInterval(t); }, [changes]);
  const panel = useRef(null);
  useEffect(() => {
    if (!open) return;
    const close = (e) => { if (!e.target.closest?.(".design-menu, .design-field")) setOpen(null); };
    const onEsc = (e) => { if (e.key === "Escape") { e.stopPropagation(); setOpen(null); } };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", onEsc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", onEsc); };
  }, [open]);

  // Cmd+Z and Shift+Cmd+Z (Ctrl on other systems) step back and forward through the changes. A step
  // is the whole set of changes before it, so stepping back puts the styles and the props as they were.
  const past = useRef([]), future = useRef([]);
  const latest = useRef({ changes, propChanges });
  latest.current = { changes, propChanges };
  const record = () => { past.current.push(latest.current); future.current = []; };
  const restore = (to) => {
    const now = latest.current.propChanges;
    const find = (path) => stageDocs().map((d) => d.querySelector(path)).find(Boolean);
    for (const c of now) {
      const back = to.propChanges.find((x) => x.path === c.path && x.prop === c.prop);
      const target = reach(c);
      if (target && !back) setProp(target, c.prop, c.from);
    }
    for (const c of to.propChanges) { const target = reach(c); if (target) setProp(target, c.prop, c.value); }
    setChanges(to.changes);
    setPropChanges(to.propChanges);
    // The component takes the props back on its next render; read it again after.
    setTimeout(() => redraw((n) => n + 1), 50);
  };
  const step = (back) => {
    const [from, to] = back ? [past, future] : [future, past];
    if (!from.current.length) return;
    to.current.push(latest.current);
    restore(from.current.pop());
  };
  useEffect(() => {
    const attached = new Set();
    const onKey = (e) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== "z") return;
      if (e.target.closest?.("input, textarea, [contenteditable=true]")) return;
      e.preventDefault();
      step(!e.shiftKey);
    };
    const attach = () => { for (const d of stageDocs()) if (!attached.has(d)) { attached.add(d); d.addEventListener("keydown", onKey, true); } };
    attach();
    const timer = setInterval(attach, 500);
    return () => { clearInterval(timer); for (const d of attached) d.removeEventListener("keydown", onKey, true); };
  }, []);

  if (!active) return null;
  if (!alive(chosen)) return <div className="design-empty" />;
  const doc = chosen.ownerDocument;
  const tokens = readTokens(doc);
  const sections = propertiesOf(chosen);
  const component = componentOf(chosen);
  // What this page switched is what the component now has (React may still hand back its older copy).
  const here = pathOf(chosen);
  const props = (component ? propsOfComponent(component) : []).map((p) => {
    const switched = propChanges.find((c) => (c.path === here || c.fiber === component || c.fiber === component?.alternate) && c.prop === p.name);
    return switched ? { ...p, value: switched.value, options: p.options.includes(switched.value) ? p.options : [...p.options, switched.value] } : p;
  });
  const canSwitch = Boolean(rendererIn(doc.defaultView));
  const pickProp = (prop, value) => {
    record();
    if (!setProp(chosen, prop.name, value)) return;
    const path = pathOf(chosen);
    setPropChanges((now) => {
      const earlier = now.find((c) => (c.path === path || c.fiber === component || c.fiber === component.alternate) && c.prop === prop.name);
      const from = earlier ? earlier.from : prop.value;
      const rest = now.filter((c) => c !== earlier);
      return from === value ? rest : [...rest, { path, fiber: component, win: doc.defaultView, prop: prop.name, from, value, component: component.type.displayName || component.type.name, element: describe(chosen), state: stateName }];
    });
    setOpen(null);
    setTimeout(() => redraw((n) => n + 1), 50);
  };

  const pick = (row, option) => {
    record();
    const path = pathOf(chosen);
    const before = shown(row, tokens);
    const unit = row.kind === "space" || row.kind === "radius" || row.kind === "text" ? "px" : "";
    setChanges((now) => [
      ...now.filter((c) => !(c.path === path && c.key === row.key)),
      { path, key: row.key, label: row.label, props: row.props, css: option.css, element: describe(chosen), name: nameOf(chosen),
        from: before.token ?? `${before.text}${unit}`, to: option.token ? option.label : `${option.label}${unit}`, state: stateName },
    ]);
    setOpen(null);
  };
  // A change made of several declarations at once (alignment, direction), with its own words for before and after.
  const pickStyle = (key, label, decls, from, to) => {
    if (from === to) return;
    record();
    const path = pathOf(chosen);
    setChanges((now) => [
      ...now.filter((c) => !(c.path === path && c.key === key)),
      { path, key, label, decls, element: describe(chosen), name: nameOf(chosen), from, to, state: stateName },
    ]);
  };
  const flowDecls = (flow, h, v) => {
    const start = (x) => (flow.grid ? x : x === "center" ? "center" : `flex-${x}`);
    const [main, cross] = flow.direction === "column" ? [v, h] : [h, v];
    return flow.grid ? [["justify-items", start(h)], ["align-items", start(v)], ["justify-content", start(h)], ["align-content", start(v)]]
      : [["justify-content", start(main)], ["align-items", start(cross)]];
  };
  const words = { start: { v: "top", h: "left" }, center: { v: "center", h: "center" }, end: { v: "bottom", h: "right" } };
  const where = (h, v) => (h === "center" && v === "center" ? "center" : `${words[v].v} ${words[h].h}`);
  const copy = async () => {
    const lines = [
      ...propChanges.map((c) => `- <${c.component}> around ${c.element} (selector ${c.path}, state "${c.state}"): prop ${c.prop} ${JSON.stringify(c.from)} → ${JSON.stringify(c.value)}. Change it where this instance is rendered.`),
      ...changes.map((c) => `- ${c.name}, ${c.element} (selector ${c.path}, state "${c.state}"): ${c.label.toLowerCase()} ${c.from} → ${c.to}`),
    ];
    const text = `Design changes from the preview of ${source}:\n${lines.join("\n")}\n\nWrite them in the code the way it already does it: the token named, in the component's own styles, so every state of it gets them.`;
    try { await navigator.clipboard.writeText(text); } catch {}
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="design" ref={panel}>
      {states.length > 1 && (
        <section className="design-section">
          <h4>State</h4>
          <div className="design-row">
            <button className={`design-field${open === "state" ? " open" : ""}`} data-chrome-tip="State" aria-label="State" onClick={() => setOpen(open === "state" ? null : "state")}>
              <span className="design-state">{stateName}</span>
              <span className="design-icon"><Icon name="chev" /></span>
            </button>
            {open === "state" && (
              <div className="design-menu design-states">
                {states.flatMap((state, i) => [
                  ...(state.group && state.group !== states[i - 1]?.group ? [<div key={`g:${state.group}`} className="design-group">{state.group}</div>] : []),
                  <button key={state.key} className={`design-option${state.key === shownKey ? " on" : ""}`} onClick={() => { setOpen(null); onShow(state.key); }}>
                    <span /><span>{state.name}</span><span />
                  </button>,
                ])}
              </div>
            )}
          </div>
        </section>
      )}
      {changes.length + propChanges.length > 0 && slot && createPortal(
        <div className="design-actions">
          <button className="chrome-icon" data-chrome-tip="Undo all changes" aria-label="Undo all changes" onClick={() => { record(); restore({ changes: [], propChanges: [] }); }}><Icon name="undo" /></button>
          <button className="chrome-icon" data-chrome-tip={copied ? "Copied for the agent" : "Copy the changes for the agent"} aria-label="Copy the changes for the agent" onClick={copy}><Icon name={copied ? "check" : "copy"} /></button>
        </div>, slot
      )}
      {canSwitch && props.length > 0 && (
        <section className="design-section">
          <h4>{component.type.displayName || component.type.name}</h4>
          <div className="design-props">
            {props.map((prop) => (
              <div key={prop.name} className="design-prop">
                <span className="design-prop-name">{prop.name}</span>
                <div className="design-row">
                  {prop.type === "boolean" ? (
                    <button className={`design-switch${prop.value ? " on" : ""}`} role="switch" aria-checked={prop.value} aria-label={prop.name} onClick={() => pickProp(prop, !prop.value)}><span /></button>
                  ) : prop.type === "string" && prop.options.length > 1 ? (
                    <>
                      <button className={`design-field${open === `prop:${prop.name}` ? " open" : ""}`} aria-label={prop.name} onClick={() => setOpen(open === `prop:${prop.name}` ? null : `prop:${prop.name}`)}>
                        <span className="design-state">{prop.value}</span>
                        <span className="design-icon"><Icon name="chev" /></span>
                      </button>
                      {open === `prop:${prop.name}` && (
                        <div className="design-menu design-states">
                          {prop.options.map((o) => (
                            <button key={o} className={`design-option${o === prop.value ? " on" : ""}`} onClick={() => pickProp(prop, o)}><span /><span>{o}</span><span /></button>
                          ))}
                        </div>
                      )}
                    </>
                  ) : (
                    <input className="design-field design-input" aria-label={prop.name} defaultValue={String(prop.value)} key={`${prop.name}:${prop.value}`}
                      onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
                      onBlur={(e) => { const v = prop.type === "number" ? Number(e.target.value) : e.target.value; if (v !== prop.value && !(prop.type === "number" && Number.isNaN(v))) pickProp(prop, v); }} />
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
      {sections.map((section) => (
        <section key={section.title} className="design-section">
          <h4>{section.title}</h4>
          {section.size && (
            <div className="design-rows design-sizes">
              {[["w", "Width", section.size.w, section.size.width], ["h", "Height", section.size.h, section.size.height]].map(([axis, label, mode, value]) => (
                <div key={axis} className="design-row">
                  <div className={`design-field design-dim${open === `size:${axis}` ? " open" : ""}`}>
                    <span className="design-axis">{axis.toUpperCase()}</span>
                    <input className="design-size-input" aria-label={label} defaultValue={value} key={`${axis}:${value}:${mode}`}
                      onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
                      onBlur={(e) => { const v = Math.round(Number(e.target.value)); if (v > 0 && (v !== value || mode !== "fixed")) pickStyle(axis === "w" ? "width" : "height", label, sizeDecls(axis, "fixed", v, section.size), `${MODES[mode].toLowerCase()} ${value}px`, `fixed ${v}px`); }} />
                    <button className="design-mode" data-chrome-tip={`${label}: ${MODES[mode]}`} aria-label={`${label} mode`} onClick={() => setOpen(open === `size:${axis}` ? null : `size:${axis}`)}>{MODES[mode]}<Icon name="chev" /></button>
                  </div>
                  {open === `size:${axis}` && (
                    <div className="design-menu design-states">
                      {Object.entries(MODES).map(([m, name]) => (
                        <button key={m} className={`design-option${m === mode ? " on" : ""}`} onClick={() => { setOpen(null); pickStyle(axis === "w" ? "width" : "height", label, sizeDecls(axis, m, value, section.size), `${MODES[mode].toLowerCase()} ${value}px`, m === "fixed" ? `fixed ${value}px` : name.toLowerCase()); }}>
                          <span /><span>{m === "fixed" ? `Fixed ${label.toLowerCase()}` : m === "hug" ? "Hug contents" : "Fill container"}</span><span />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
          <div className={`design-rows${section.title === "Layout" ? " two" : ""}`}>
            {section.rows.map((row) => {
              const now = shown(row, tokens);
              const options = optionsFor(row, tokens);
              return (
                <div key={row.key} className="design-row">
                  <button className={`design-field${open === row.key ? " open" : ""}`} data-chrome-tip={row.label} aria-label={row.label} onClick={() => setOpen(open === row.key ? null : row.key)}>
                    {row.kind === "color" ? <span className="design-swatch" style={{ background: row.value }} /> : <span className="design-icon"><Icon name={row.icon} /></span>}
                    {now.token ? <span className="design-token">{now.token}</span> : <span className="design-value">{now.text}</span>}
                  </button>
                  {open === row.key && (
                    <div className="design-menu">
                      {options.length === 0 && <div className="design-none">No tokens of this kind</div>}
                      {options.map((o) => (
                        <button key={o.label} className={`design-option${same(o.value, row.value) ? " on" : ""}`} onClick={() => pick(row, o)}>
                          <span className="design-sample">{row.kind === "color" ? <span className="design-swatch" style={{ background: o.value }} /> : row.kind === "text" ? <span style={{ font: `600 ${Math.min(o.value, 20) * 0.75}px/1 system-ui` }}>Aa</span> : null}</span>
                          <span>{o.label}</span>
                          <span className="design-option-value">{row.kind === "color" ? toHex(o.value) : o.token ? Math.round(o.value) : ""}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          {section.flow && (
            <div className="design-flow">
              <div className="design-align" role="group" aria-label="Alignment">
                {["start", "center", "end"].flatMap((v) => ["start", "center", "end"].map((h) => (
                  <button key={`${v}${h}`} className={`design-align-cell${section.flow.h === h && section.flow.v === v ? " on" : ""}`} data-chrome-tip={`Align ${where(h, v)}`} aria-label={`Align ${where(h, v)}`}
                    onClick={() => pickStyle("align", "Alignment", flowDecls(section.flow, h, v), where(section.flow.h, section.flow.v), where(h, v))}><span /></button>
                )))}
              </div>
              {!section.flow.grid && (
                <div className="design-direction">
                  {["row", "column"].map((d) => (
                    <button key={d} className={`chrome-icon${section.flow.direction === d ? " sel" : ""}`} data-chrome-tip={d === "row" ? "Side by side" : "One under another"} aria-label={d === "row" ? "Side by side" : "One under another"}
                      onClick={() => pickStyle("direction", "Direction", [["flex-direction", d]], section.flow.direction, d)}><Icon name={d} /></button>
                  ))}
                </div>
              )}
            </div>
          )}
          {section.textAlign && (
            <div className="design-direction design-text-align">
              {["start", "center", "end"].map((a) => (
                <button key={a} className={`chrome-icon${section.textAlign === a ? " sel" : ""}`} data-chrome-tip={`Text ${words[a].h}`} aria-label={`Text ${words[a].h}`}
                  onClick={() => pickStyle("text-align", "Text align", [["text-align", a === "start" ? "left" : a === "end" ? "right" : "center"]], words[section.textAlign].h, words[a].h)}><Icon name={`text${a[0].toUpperCase()}${a.slice(1)}`} /></button>
              ))}
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
