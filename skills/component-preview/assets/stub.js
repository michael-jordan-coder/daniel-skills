// This project's stubs: what the app reads from outside itself, defined before any of its modules
// reads it. The shell imports this first, so it must not import the app. Replace the examples below
// with what this app actually reaches (when a preview throws "x is not a function", add that one);
// if the app reads nothing from outside, leave this file without code.
//
// Calls the state decides answer from the shown state (`answer(route)`, or `shownState()`); calls
// the app makes on its own at start never settle (`never`), so a late answer cannot overwrite the
// state; native confirmations answer "Cancel".
//
// In Next.js the route that hosts the shell is rendered on the server too: guard everything here with
// `if (typeof window !== "undefined")`.
import { noop, never, answer, shownState } from "./state.js";

// Example: a bridge an Electron preload installs.
// window.bridge = {
//   api: (method, route) => answer(route, method),
//   loadAccount: never,
//   confirm: async () => "Cancel",
//   onEvent: () => noop,
// };

// Example: data the app fetches itself, answered from the shown state's `api`.
// const realFetch = window.fetch;
// window.fetch = async (url, init) => {
//   const route = new URL(url, location.href).pathname.replace(/^\/api\//, "");
//   if (shownState().api?.[route] === undefined) return realFetch(url, init);
//   return new Response(JSON.stringify(await answer(route, init?.method ?? "GET")), { headers: { "content-type": "application/json" } });
// };
