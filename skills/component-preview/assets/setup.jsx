// This project's setup, as its entry file does it, plus what every component needs around it. The
// shell imports this after stub.js. Replace the examples with this app's own; JSX is fine here.
//
// - Its styles, in the entry's order, and its setup calls (fonts, tooltips, i18n, an icon registry).
//   Also a module the app imports for its side effects elsewhere than the entry (a store that sets
//   the theme on <html> when imported).
// - `applyStore(store)`: how a state's store snapshot reaches the app's store, before mount.
// - `Wrapper`: the providers the app wraps every screen in (router, theme, query client, toasts),
//   so no preview has to repeat them.
// - `applyTheme(mode)`: only for an app that switches light and dark some other way than
//   `prefers-color-scheme` (a class or attribute on <html>, its store). The shell's theme icon calls
//   it with "light" or "dark". An app on `prefers-color-scheme` leaves it out: the shell handles it.

// import "../src/index.css";
// import { installTooltips } from "../src/tooltips.js";
// installTooltips();

export const applyStore = (store) => {
  // Zustand, store exported:    useAppStore.setState(store);
  // Zustand, only setters:      if (store.theme) setTheme(store.theme);
  // Redux:                      reduxStore.dispatch({ type: "preview/replace", payload: store });
  // A store with its own setter: set(store);
};

// export const applyTheme = (mode) => {
//   document.documentElement.classList.toggle("dark", mode === "dark");   // Tailwind's class mode
//   // document.documentElement.dataset.theme = mode;                    // an attribute
// };

// export function Wrapper({ children }) {
//   return <MemoryRouter><ThemeProvider><Toasts>{children}</Toasts></ThemeProvider></MemoryRouter>;
// }
