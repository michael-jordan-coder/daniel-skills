# React on Vite

Tested on a Vite + React + TypeScript web app (Zustand, React Router, a UI kit) and on an Electron app's Vite renderer.

## Where the folder goes

`previews/` goes inside the Vite `root` (read `vite.config.*`: `root`, or the folder of the config when there is none). Vite then serves `previews/index.html` at `/previews/` and `previews/preview.html` at `/previews/preview.html`, compiles the `.jsx` and `.tsx` files, and runs the config's plugins and aliases on them, so `@/components/...` and SVG imports work in a preview as in the app.

A folder outside the root needs `server.fs.allow`; keep it inside instead.

A project with several Vite configs (an app and a docs site, a renderer and a preload): use the one that serves the component.

## The shell as it is

Nothing in the shell changes on Vite. `import.meta.glob` finds the previews, `?raw` gives the index each preview's `source`, and hot reload keeps every open preview current as the component or its CSS changes.

## What to watch

- **Entry side effects.** `setup.jsx` repeats what `main.tsx` does before it renders: the CSS in the same order, fonts, i18n, a theme class on `<html>`. Read the entry; missing one shows as a component that looks almost right.
- **The router.** A component that uses links or `useNavigate` needs a router: `Wrapper` puts `MemoryRouter` around every preview (never `BrowserRouter`, which would read the previews' own address). A component that reads route params gets them from `MemoryRouter`'s `initialEntries` in its `Stage`.
- **Data libraries.** A query client (TanStack Query, SWR) goes in `Wrapper` with retries off, so a failed state shows at once; its fetches answer from `stub.js` (`answer(route)`).
- **`import.meta.env`.** Works as in the app. A component that hides itself without a key (an SDK, a feature flag) gets the key it checks from the state, not from the real `.env`.
- **Tailwind v4.** It skips gitignored files when it scans for classes, so a class used only in a preview's `Stage` is never generated; use classes the app already uses, or `style`.
- **The port.** Run the project's own dev command. Its port may differ from the config (a port already taken moves it); read it from the output.
