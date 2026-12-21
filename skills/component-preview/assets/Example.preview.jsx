// The preview of src/PATH/TO/Component.jsx: its states, and where it stands. The shell (shell.jsx)
// does the rest. Copy this file as <ComponentName>.preview.jsx.
import { useState } from "react";
import { noop, never } from "./state.js";
import Component from "../src/PATH/TO/Component.jsx";

// The file this previews (the index lists it by this name), and what the app puts behind it, as a
// CSS background ("var(--surface)", "#ffffff").
export const source = "src/PATH/TO/Component.jsx";
export const background = "#ffffff";

// The store every state starts from (optional): a state's own `store` goes on top of it, so a state
// that sets nothing in the store never keeps the state before it.
// export const store = { theme: "light" };

// The states. Each: a name, an optional group, and what puts the component in it:
//   props   passed by Stage
//   store   a snapshot setup.jsx's applyStore writes (over the preview's `store`), before mount
//   api     answers by route for the stubs; "never" for one that never settles, an Error to fail
//   storage localStorage keys, before mount
//   events  a stream the stubs replay (a chat)
//   steps   real actions after mount, for states the component keeps to itself:
//           ["click", "Share"]                    a control by its aria-label or text, exactly
//           ["click", ".item[data-id='x'] .choose"] by selector (starts with ".", "#" or "[")
//           ["type", "Search", "zzz"]             into a field by aria-label, placeholder or label
//           ["wait", 2000]                        for something slow to settle
export const states = [
  { name: "Default", props: {} },
  // { group: "Data", name: "Empty", props: { items: [] } },
  // { group: "Data", name: "Loading", api: { "items": "never" } },
  // { group: "Sharing", name: "Popover open", steps: [["click", "Share"]] },
  // { group: "Search", name: "No results", steps: [["type", "Search", "zzz"]] },
];

// Where the component stands: wrapped in the app's own elements if its styles depend on them.
export const Stage = ({ state }) => <Component {...state.props} />;
