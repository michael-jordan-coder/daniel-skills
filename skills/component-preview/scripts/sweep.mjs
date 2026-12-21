#!/usr/bin/env node
// The quick sweep (SKILL.md, step 5): opens previews in a headless Chrome, shows every state, and
// reports what went wrong, so the agent reads a few lines instead of writing a checker each time.
//
//   node sweep.mjs <dev server> [Name ...] [--wait ms]
//   node sweep.mjs http://localhost:5173                 every preview the index lists
//   node sweep.mjs http://localhost:5173 Sidebar Chat    just these
//   node sweep.mjs http://localhost:3000 Home --wait 3000   a state that waits on something slow
//
// For each state it reports: errors in the console (React's warnings among them), exceptions and
// rejected promises nobody caught, a step that found no control, and a stage with nothing on it.
// Exit code 0 when every state is clean, 1 when something was found, 2 when it could not run.
// Needs Node 22 or newer (fetch and WebSocket built in) and Chrome or Chromium; CHROME=<path>
// points at a browser elsewhere.
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const args = process.argv.slice(2);
const waitAt = args.indexOf("--wait");
const settle = waitAt >= 0 ? Number(args.splice(waitAt, 2)[1]) : 900;
const [base, ...names] = args;
if (!base || !/^https?:\/\//.test(base)) {
  console.error("Usage: node sweep.mjs <dev server, e.g. http://localhost:5173> [Name ...] [--wait ms]");
  process.exit(2);
}
const origin = base.replace(/\/+$/, "").replace(/\/previews.*$/, "");

const browsers = [
  process.env.CHROME,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/usr/bin/chromium-browser",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
].filter(Boolean);
const chromePath = browsers.find((p) => existsSync(p));
if (!chromePath) { console.error("No Chrome or Chromium found; set CHROME=<path to the browser>."); process.exit(2); }

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const profile = mkdtempSync(join(tmpdir(), "preview-sweep-"));
const port = 9300 + Math.floor(Math.random() * 600);
const chrome = spawn(chromePath, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, "--window-size=1440,900", "about:blank"], { stdio: "ignore" });
const done = (code) => { try { chrome.kill(); } catch {} try { rmSync(profile, { recursive: true, force: true }); } catch {} process.exit(code); };
process.on("SIGINT", () => done(2));

// A small client for Chrome's debugging protocol, on one page.
let targets;
for (let i = 0; i < 50 && !targets; i++) { await wait(100); try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); } catch {} }
const page = targets?.find((t) => t.type === "page");
if (!page) { console.error("Chrome did not start."); done(2); }
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let nextId = 0;
const pending = new Map();
const listeners = [];
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  else if (m.method) for (const l of listeners) l(m);
};
const send = (method, params = {}) => new Promise((r) => { const id = ++nextId; pending.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
const run = async (expression) => (await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result?.result?.value;

// What the page says while a state shows. Dev-server chatter and React's notice about a root made
// twice (a hot reload of the shell) are not the component's.
let heard = [];
const noise = /\[vite\]|Download the React DevTools|createRoot\(\) on a container that has already been passed/;
listeners.push(({ method, params }) => {
  if (method === "Runtime.consoleAPICalled" && (params.type === "error" || params.type === "assert")) {
    // Fill a format string ("%o", "%s") with its arguments, as the console shows it.
    const parts = params.args.map((a) => String(a.value ?? a.description ?? ""));
    let text = parts.shift() ?? "";
    text = text.replace(/%[osdifcO]/g, () => (parts.length ? parts.shift() : "")) + (parts.length ? " " + parts.join(" ") : "");
    text = text.trim();
    if (!noise.test(text)) heard.push(text.startsWith("[preview]") ? `step: ${text.replace(/^\[preview\] [^:]*: /, "")}` : `console: ${text}`);
  }
  if (method === "Runtime.exceptionThrown") {
    const d = params.exceptionDetails;
    const text = d.exception?.description ?? d.text ?? "exception";
    if (!noise.test(text)) heard.push(`${/promise/i.test(d.text ?? "") ? "rejected" : "exception"}: ${text}`);
  }
  if (method === "Log.entryAdded" && params.entry.level === "error" && params.entry.source !== "network" && !noise.test(params.entry.text)) heard.push(`log: ${params.entry.text}`);
});
await send("Runtime.enable");
await send("Log.enable");
await send("Page.enable");

const open = async (url) => {
  await send("Page.navigate", { url });
  for (let i = 0; i < 150; i++) {
    await wait(100);
    const ready = await run(`document.querySelector(".chrome-list button, .preview-missing, #previews-index, nav.chrome-list a") ? true : false`);
    if (ready) return true;
  }
  return false;
};

// The previews: the ones asked for, or every one the index lists.
let list = names;
if (!list.length) {
  if (!(await open(`${origin}/previews/`))) { console.error(`No index at ${origin}/previews/ (is the dev server running there?).`); done(2); }
  await wait(300);
  list = await run(`[...document.querySelectorAll(".chrome-list a")].map((a) => decodeURIComponent(new URL(a.href).searchParams.get("p")))`) ?? [];
  if (!list.length) { console.error("The index lists no previews."); done(2); }
}

const short = (s) => s.split("\n")[0].slice(0, 220);
let problems = 0;
for (const name of list) {
  heard = [];
  if (!(await open(`${origin}/previews/preview.html?p=${encodeURIComponent(name)}`))) { console.log(`✗ ${name}: the page did not load`); problems++; continue; }
  if (await run(`Boolean(document.querySelector(".preview-missing"))`)) { console.log(`✗ ${name}: no preview by that name`); problems++; continue; }
  const states = await run(`[...document.querySelectorAll(".chrome-panel.right .chrome-list button:not(.chrome-group)")].map((b) => b.textContent)`) ?? [];
  const found = [];
  const loadNoise = heard.splice(0);
  for (let i = 0; i < states.length; i++) {
    heard = i === 0 ? loadNoise : [];
    // A page an earlier state broke is opened again, so each state is judged on its own.
    if (!(await run(`Boolean(document.querySelector(".preview-viewport"))`))) await open(`${origin}/previews/preview.html?p=${encodeURIComponent(name)}`);
    await run(`(() => { const b = [...document.querySelectorAll(".chrome-panel.right .chrome-list button:not(.chrome-group)")][${i}]; if (b) b.click(); })()`);
    await wait(settle);
    // A state with steps is judged once they are done (or after 15 seconds).
    for (let t = 0; t < 150 && (await run(`document.documentElement.dataset.steps === "running"`)); t++) await wait(100);
    const empty = await run(`(() => {
      const stage = document.querySelector(".preview-viewport");
      if (!stage) return "no stage";
      const frame = stage.querySelector(".preview-frame iframe");
      const root = frame ? frame.contentDocument?.querySelector(".preview-viewport") : stage;
      if (!root) return null;
      if (root.querySelector(".preview-error")) return "the component threw (the stage shows its error)";
      const seen = [...root.querySelectorAll("*")].some((e) => { if (e.closest(".preview-handle, .preview-width, .design-overlay")) return false; const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2; });
      return seen || root.textContent.trim() ? null : "the stage is empty";
    })()`);
    const issues = [...new Set(heard.map(short))];
    if (empty) issues.push(empty);
    if (issues.length) found.push([states[i], issues]);
  }
  if (!states.length) found.push(["(no states)", [...new Set(heard.map(short)), "the preview lists no states"]]);
  if (found.length) {
    problems += found.length;
    console.log(`✗ ${name}: ${found.length} of ${states.length} states`);
    for (const [state, issues] of found) for (const issue of issues) console.log(`    ${state}: ${issue}`);
  } else {
    console.log(`✓ ${name}: ${states.length} states`);
  }
}
done(problems ? 1 : 0);
