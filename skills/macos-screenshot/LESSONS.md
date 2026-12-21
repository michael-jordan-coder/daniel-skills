# Lessons

- **Changing the display resolution:** clicking System Settings > Displays fails when its window sits on another Space (background clicks do nothing). Use `scripts/display-mode.swift` (CoreGraphics `CGDisplayCopyAllDisplayModes`, then `CGConfigureDisplayWithDisplayMode` with `.permanently`). Default on a 14-inch MacBook Pro is 1512x982 (3024x1964 pixels).
- **Finding windows on other Spaces:** System Events doesn't list them; use `capture.swift list`. A full-screen window is 1512 wide at y=33.
- **Full screen without shortcuts:** set `AXFullScreen` on a specific window through System Events; never send Control-Command-F without confirming the frontmost app.
- **A Chrome window that won't come forward** may be a headless Chrome from another session (check `ps` for `--headless`). Leave it alone.
- **Two copies of the same app running:** don't assume the newest window id is the right one. Identify the window by its process or its content before capturing.

- **Electron window captured as a blank gray frame.** `screencapture -l` of an Electron window (on_screen false, same Space) returned only the title bar and gray. One computer-use `app_screenshot` of the app woke its renderer; the next `screencapture -l` was full. Now: if a native capture of an Electron window is blank, take one `app_screenshot` first, then capture again.
