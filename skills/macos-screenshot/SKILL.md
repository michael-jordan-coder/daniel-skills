---
name: macos-screenshot
description: Capture real macOS application windows as sharp, full-resolution PNG screenshots. Use when the user asks to photograph or screenshot an installed app, window, or desktop, especially for visual references. This is native screen capture, not image generation or interface reconstruction.
---

# macOS screenshots

Use macOS's native window capture. Preserve every pixel macOS supplies, including Retina backing pixels, without resizing, recompressing to JPEG, or enhancing the image with AI.

## Window capture

1. Resolve the requested app and current window. Prefer its bundle identifier or exact process name. Never reuse a window ID from a previous task.
2. List only the target app's windows with the bundled helper:

   ```sh
   /usr/bin/swift -module-cache-path /private/tmp/codex-screenshot-module-cache scripts/capture.swift list --app "Cursor"
   ```

   Run from this skill directory, or substitute the script's absolute path. `--bundle` may replace `--app`. If several windows match, use the user's context and exact title to select one. Ask only if the target remains ambiguous.
3. Capture the selected complete window:

   ```sh
   /usr/bin/swift -module-cache-path /private/tmp/codex-screenshot-module-cache scripts/capture.swift capture --window-id WINDOW_ID
   ```

   The helper calls `/usr/sbin/screencapture -x -o -t png -l WINDOW_ID OUTPUT.png`. It omits the window shadow and preserves native image resolution. It reports the absolute output path and actual pixel dimensions.
4. Inspect the saved image once to confirm the intended window and complete requested area were captured. This is part of fulfilling the screenshot request. If capture fails or the source is clipped, refresh window identity and bounds. At most one targeted retry should follow a diagnosed transient failure.
5. Show the original PNG inline using its absolute path. Open the file or reveal it in Finder as appropriate. A smaller chat preview does not change the saved original.

## Quality, scope and storage

- Default to the maximum native backing resolution that the current window and display provide. Do not claim that changing PNG metadata increases detail. Report actual dimensions when quality matters.
- Keep the full window unless the user requests a region. Do not stretch, upscale, sharpen, downsample, or crop the original as a substitute for a higher-quality capture.
- Save under `~/Pictures/Screenshots/YYYY/MM`, using the user's local date and a descriptive filename. The helper creates this directory and avoids overwriting existing files. Use `--output /absolute/path.png` only when a specific destination is requested.
- The helper does not activate apps, move windows, type, or change settings. If revealing or repositioning the target window is needed, do so only within the screenshot request's authorized scope. Preserve its layout otherwise.
- For a requested whole-display capture, use native `screencapture -x -t png -D DISPLAY_NUMBER OUTPUT.png`, with a freshly identified display and the same storage and presentation rules.
- Before every capture, make sure the built-in display is at its Default mode (1512x982 points, 3024x1964 pixels, an exact 2x, on a 14-inch MacBook Pro; on another Mac use its own Default). Check with `/usr/bin/swift -module-cache-path /private/tmp/codex-screenshot-module-cache scripts/display-mode.swift` (first line shows the current mode). If it is anything else, note that mode (width and height in points), switch with `... scripts/display-mode.swift 1512 982`, capture, then switch back with `... scripts/display-mode.swift WIDTH HEIGHT` right after the last capture, also when a capture fails. Confirm the first line shows the original mode again. This is the one setting this skill changes.
- Never change Screen Recording, Accessibility, app zoom, permissions or other settings to obtain a capture. If access is denied, stop and explain what is blocked. Do not reset privacy databases or request a permission prompt programmatically.
- Reference images may contain private content. Capture only the requested target. Do not upload, publish or reuse its content in another deliverable without authorization. For public examples or interface reconstruction, use fictional content when requested.
- Do not open logs or log windows automatically.
