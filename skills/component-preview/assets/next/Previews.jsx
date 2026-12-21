// Copy to app/previews/Previews.jsx.
"use client";

// What previews/preview.html and previews/index.html do, as a route: the root layout draws the
// site's window around every page, so this page hides it and puts the shell's own root on <body>.
// preview.html: an element #root and the shell (previews/shell.jsx, unchanged).
// index.html: its markup, style and script, repeated here (Turbopack reads no .html as raw text,
// and a page cannot run the file's script uncompiled), with absolute paths to the previews.
import "../../previews/stub.js"; // before the root layout's effects create the app's clients (an SDK keeps the fetch it finds)
import "../../previews/chrome.css";
import { useEffect } from "react";
import { panel, installTips, panelIcon } from "../../previews/chrome.js";

import { sources } from "../../previews/next-index.js";

function mountIndex() {
  const holder = Object.assign(document.createElement("div"), { id: "previews-index" });
  holder.innerHTML = `
    <style>
      html, body { margin: 0; height: 100%; }
      body { background: #f3f3f3; }
      iframe { position: fixed; top: 0; bottom: 0; right: 0; left: var(--nav-w, 200px); width: calc(100% - var(--nav-w, 200px)); height: 100%; border: 0; }
      .nav-hidden iframe { left: 0; width: 100%; }
      @media (prefers-color-scheme: dark) { body { background: #1f1f1f; } }
    </style>
    <aside class="chrome-panel left">
      <div class="chrome-head"><button class="chrome-icon" id="hide" data-chrome-tip="Hide Previews" aria-label="Hide Previews"></button></div>
      <nav class="chrome-list"></nav>
      <div class="chrome-handle" data-chrome-tip="Drag to resize, double-click to reset"></div>
    </aside>
    <button class="chrome-icon chrome-show left" id="show" data-chrome-tip="Show Previews" aria-label="Show Previews"></button>
    <iframe title="Preview"></iframe>`;
  document.body.append(holder);

  // index.html's script, with the folder's paths.
  document.querySelector("#hide").innerHTML = panelIcon("left");
  document.querySelector("#show").innerHTML = panelIcon("left");
  panel({ key: "nav", side: "left", handle: holder.querySelector(".chrome-handle"), hide: document.querySelector("#hide"), show: document.querySelector("#show"), initial: 200 });
  installTips();
  const entries = Object.entries(sources).map(([path, source]) => {
    const id = path.slice(2).replace(/\.preview\.jsx$/, "");
    if (!source) return { id, name: id, tip: id };
    const [first, ...rest] = source.split(/,\s*/);
    const [file, part] = first.split(/\s+/);
    const base = file.split("/").pop();
    return { id, name: part ? `${base} · ${part}` : base, tip: [first, ...rest].join(", ") };
  }).sort((a, b) => a.name.localeCompare(b.name));
  const nav = holder.querySelector(".chrome-list");
  const frame = holder.querySelector("iframe");
  const show = (id) => {
    frame.src = `/previews/preview.html?p=${encodeURIComponent(id)}`;
    for (const a of nav.children) a.classList.toggle("on", a.dataset.id === id);
    history.replaceState(null, "", `#${id}`);
  };
  for (const { id, name, tip } of entries) {
    const a = Object.assign(document.createElement("a"), { href: `/previews/preview.html?p=${encodeURIComponent(id)}`, textContent: name });
    a.dataset.id = id;
    a.dataset.chromeTip = tip;
    a.onclick = (e) => { e.preventDefault(); show(id); };
    nav.append(a);
  }
  const asked = decodeURIComponent(location.hash.slice(1));
  show(entries.some((e) => e.id === asked) ? asked : entries[0]?.id);
}

export function Previews({ page }) {
  useEffect(() => {
    // Hide what the site's layout drew before this page mounted (its nav, its frame), and only
    // that: a dialog the component portals into <body> later has to show.
    for (const el of document.body.children) if (!el.matches("script, nextjs-portal, #root, #previews-index, .chrome-tip")) el.dataset.previewsHidden = "";
    if (page === "preview.html") {
      if (document.getElementById("root")) return;
      document.body.append(Object.assign(document.createElement("div"), { id: "root" }));
      import("../../previews/shell.jsx");
    } else if (!document.getElementById("previews-index")) {
      mountIndex();
    }
  }, [page]);
  return <style>{`[data-previews-hidden] { display: none !important; }`}</style>;
}
