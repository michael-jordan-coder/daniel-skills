# Other builds (not tested)

The shell needs three things from the dev server: it serves files from a folder by their path (so `previews/preview.html` opens), it compiles JSX or TSX and CSS imports in those files, and it lists the previews with `import.meta.glob` or `require.context` (the shell uses whichever there is). Find out which of the three the project's build gives, and bridge only what is missing. Tell the user this path is untested.

## Built on Vite underneath

**Remix or React Router (framework mode), TanStack Start, Astro with React.** Vite compiles the files, but the framework owns the HTML and the routes, so a file in a folder may not be served. Try `vite.md` first: open `/previews/preview.html` on the dev server. If the framework answers it with its own 404, host the shell from a route the way `nextjs.md` does (a dev-only route that adds `<div id="root">` and imports `previews/shell.jsx`), and keep everything else as on Vite.

## webpack or Create React App

No HTML file is served from a folder through the compiler. The shell lists the previews with webpack's `require.context` by itself.

- The index: read each preview's `source` as an export with `require.context` (as `assets/next/next-index.js` does), since there is no `?raw`.
- The page: a dev-only route or a second entry (`HtmlWebpackPlugin` for `previews/preview.html`) that mounts the shell.

## Parcel, Rsbuild

Both serve HTML entries and compile JSX. Neither has `import.meta.glob` or `require.context` (Parcel has a glob import, `import * as previews from "./*.preview.jsx"`; Rsbuild has `import.meta.webpackContext`), so the shell's lines that list the previews are the one change to it; mark them in the file as this project's.

## Not React

The shell renders React components and reads React's internals for the design tab's props. A Vue, Svelte or Solid app needs a shell of its own; this one does not apply.
