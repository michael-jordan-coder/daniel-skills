# Next.js

Tested on two Next.js 16 sites (App Router, Turbopack): one on 16.1 with a locale segment and its
`<html>` in `app/[locale]/layout.tsx`, one with `<html>` in the root layout. Read this instead of the
Vite setup; everything else in SKILL.md holds.

Next serves no HTML file from a folder through its compiler, so a route hosts the shell. The shell,
`stub.js`, `setup.jsx` and the previews stay in `previews/` as on Vite, and the addresses stay the
same (`/previews/`, `/previews/preview.html?p=<Name>`). `assets/next/` has a starting point for the
three files the route needs, each saying where it goes. Every Next site is set up a little
differently, so answer the checks below in this project first and adapt the files to the answers.

## The route

- `app/previews/[[...name]]/page.jsx`: `notFound()` outside development; renders the client
  component below with the requested page.
- `app/previews/Previews.jsx` (client): imports `previews/stub.js` **statically**, at the top (the
  root layout's code runs before any effect, and an SDK client created there keeps the real
  `fetch`); hides what the site's layout drew; for `preview.html` appends `<div id="root">` to
  `<body>` and imports `shell.jsx` dynamically (the shell makes its own React root); for the index
  rebuilds `index.html`'s sidebar in code, since a page cannot run that file's script.
- `previews/next-index.js`: each preview's `source`, for the index, with `require.context` (the glob
  must sit inside `previews/`).

## Checks, in this project

1. **Where is `<html>`?** Read `app/layout.tsx`. If it renders `<html>` and `<body>`, the route uses
   them. If it only passes `children` through (the document lives in a segment such as
   `app/[locale]/layout.tsx`), the route has no document: give it `app/previews/layout.jsx` that
   renders `<html lang="en" suppressHydrationWarning><body>{children}</body></html>`. Never add that
   file when the root layout already has `<html>`: a document inside a document breaks the page.
2. **What does the layout draw?** Whatever the root layout puts in `<body>` (a nav, a frame, a
   footer) shows around the shell unless hidden. `Previews.jsx` marks the elements already in
   `<body>` when it mounts and hides only those, so a dialog or lightbox the component portals into
   `<body>` later still shows. Never hide everything but the shell's own elements.
3. **Does a middleware or proxy redirect?** Read `middleware.ts` or `proxy.ts` (Next 16's name). A
   locale prefix, a sign-in redirect or a rewrite sends `/previews/` somewhere else: add `previews`
   to its matcher's exclusions.
4. **Which bundler, which version?** `require.context` lists files on webpack and on every
   Turbopack; `import.meta.glob` exists only from Next 16.3 and finds nothing for a pattern that
   starts with `../`. The shell picks whichever there is; `next-index.js` uses `require.context`.
5. **Does it render on the server?** Client components render on the server too: guard everything
   in `stub.js` with `typeof window !== "undefined"`, or a bare `window` is a 500.
6. **Which Next hooks do the components call?** The shell's React root has none of Next's contexts:
   components that call `usePathname()`, `useRouter()` or `useSearchParams()` need `Wrapper` (or
   `Stage`) to provide them (`PathnameContext` from
   `next/dist/shared/lib/hooks-client-context.shared-runtime`, `AppRouterContext` from
   `next/dist/shared/lib/app-router-context.shared-runtime`).
7. **Fonts and the theme.** `next/font` works in `setup.jsx`: call it there and put its `variable`
   classes on `<html>`, as the layout does. A theme set by `next-themes` with `attribute="class"`
   is `applyTheme`'s job.

## Limits

- React loads before the shell in Next, so the design tab cannot switch a component's props there
  (its styles still work); the props section does not show.
- A server component that fetches its own data cannot take a state from outside; preview the part
  that shows the data instead, and pass it the state's data.

## Checking

The index is `/previews/`, one preview `/previews/preview.html?p=<Name>`, on the port `next dev`
runs on. The first load compiles the route and can take several seconds; judge the sweep after it.
