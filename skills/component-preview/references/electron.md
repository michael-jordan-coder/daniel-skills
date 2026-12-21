# Electron (Vite renderer)

Tested on an Electron app whose windows are React on Vite. Read `vite.md` first: the renderer is a Vite app, and the folder goes inside its root (often `src/renderer/` or `ui/`). Then:

## The bridge

The renderer talks to the main process through what the preload script exposes (`contextBridge.exposeInMainWorld("api", ...)`, read as `window.api`). In a browser that object is not there, so `stub.js` builds it, before any app module runs:

- Read the preload script for every method the renderer calls; stub only those.
- A request the state decides (`window.api.invoke("projects/list")`) answers from `answer(route)`.
- A subscription (`onEvent(fn)`) returns an unsubscribe, and replays the state's `events` when the state has them.
- What the app asks for by itself at start (account, update check, app info) never settles (`never`): an answer arriving later would overwrite the state.
- A native confirmation (`ask`, `showMessageBox`) answers "Cancel"; a file picker answers `null`.
- Set what the preload sets on `<html>` (a platform attribute such as `data-platform="darwin"`), since the app's CSS may read it.

## The window

- A component that is a whole window takes its size from where the window is made (`new BrowserWindow({ width, height, minWidth })`); give its `Stage` that size.
- The title bar region (`-webkit-app-region: drag`) is just a strip in a page; it shows, it does not drag.

## What a page cannot show

Tell the user: window materials (vibrancy, Mica), native menus and context menus, native dialogs, the system title bar and traffic lights, and a theme the app sets through `nativeTheme` (the theme switch in the shell sets `prefers-color-scheme` rules instead).
