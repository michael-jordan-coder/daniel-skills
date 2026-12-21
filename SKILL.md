---
name: 60fps
description: Watch a video by seeing every frame at 60 frames per second, not a few stills. Use whenever the user shares a video link or asks to watch, look at, study or analyze a video, even if they do not say "frames" - a YouTube or youtu.be link, a share.google link to a video, Vimeo or any page with an HTML5 video, a local .mp4/.mov/.webm file, "watch this video", "צפה בסרטון", "תסתכל על הסרטון", a brand film, a product launch video, an ad, a screen recording, a motion reference, an animation they want to copy or learn from. Reads the whole video as contact sheets: local files through ffmpeg, links in the user's own Chrome (Claude in Chrome).
---

# Watch a video, every frame

"Watching" a video means seeing every frame at 60 fps (30 for sources of 30 fps or less, where 60 would only repeat frames) and describing the motion from that, never from a handful of stills or a transcript. Every frame is laid out on contact sheets that you read in order: 15 frames per row, 13 rows per sheet. That is a quarter second per row and 3.25 seconds per sheet at 60 fps, twice that at 30.

Two ways in, by where the video is:

- **A file on this computer:** `scripts/sheets.py`, the section right below. No browser.
- **A link:** the page script, sections 1 to 7.

Both end with the report in section 8.

## Local file: ffmpeg

Needs `ffmpeg` and `uv` (`brew install ffmpeg uv`; if one is missing, ask the user before installing).

1. Run `uv run <skill folder>/scripts/sheets.py "<video>" --out "<temp folder>"`. It writes `overview.png` (30 evenly spaced moments) and `sheet-001.png`, `sheet-002.png` and on (every frame), and prints `fps`, `frames` and `sheets`. For a range in seconds add `--start 60 --end 120`; to force a rate, `--fps 60`.
2. Over 45 sheets: tell the user how many there are and ask whether they want all of it or a range.
3. Read `overview.png`, then every sheet in order with the Read tool. What to note is in section 5, step 2.
4. For detail, up to 6 moments: the same command with `--detail 1.25 2.4 3.1` writes `detail.png` at 480x270 each.
5. `hdr: true` (common in phone recordings) means the colors come out washed out. Do not report on color from these sheets without saying so.
6. Delete the temp folder when done, then write the report.

## The page script

It seeks the video frame by frame inside the page, keeps each frame as a small bitmap, and draws the sheets over the page for you to screenshot. All of it lives in `scripts/60fps.js` (this skill's folder). Read that file and paste it whole into the javascript tool; never retype it. It installs `window.__wv`, and every step below is a one-line call on it. Thumbnails keep the video's own shape (4:3, square and vertical videos are not stretched; vertical ones get fewer rows per sheet and wider overview rows).

## 1. Open the video in Chrome

1. Load the Chrome tools in one ToolSearch call:
   `select:mcp__claude-in-chrome__tabs_context_mcp,mcp__claude-in-chrome__tabs_create_mcp,mcp__claude-in-chrome__navigate,mcp__claude-in-chrome__javascript_tool,mcp__claude-in-chrome__computer,mcp__claude-in-chrome__tabs_close_mcp`
2. `tabs_context_mcp`, then open a new tab with `tabs_create_mcp` (remember its id, you close it at the end).
3. Pick the address:
   - YouTube: open `https://www.youtube.com/watch?v=<id>`. For `youtu.be/<id>` and `/shorts/<id>` use the same watch URL.
   - A Google share link (`share.google/...`) lands on a Google results page: navigate, read the real video id from the resulting address or the first YouTube result, then open the watch URL.
   - Any other site: open the page. If the video sits in an iframe (Vimeo embeds and the like), read the iframe's `src` and open that directly, since the script only sees videos in the top page.
   - Check the first sheet: if every cell is the same frame while the overview should change, seeking failed. Do not read on.
4. Keep that tab in front while you work: background tabs decode slowly.

## 2. Install and set up

Paste `scripts/60fps.js` with `await __wv.setup()` as the last line of the same call. It mutes, pauses, asks YouTube for 1080p, waits for the duration, plays a moment to find the video's own frame rate, and probes drawing. Read the result:

- `ok: false`: no video on the page. Find the right page or iframe.
- `youtubeAd: true`: an ad is playing in the same element. Click Skip or wait it out (`computer` screenshot to see), then run `await __wv.setup()` again.
- `drawable: false`, `drm: true` or `mode: "screenshots"`: frames cannot be drawn (DRM, or the browser refused). Use the fallback in section 6.
- `tainted: true` alone should be fine: a cross-origin video taints the canvas, which blocks reading pixels back but not drawing them, and the method only draws and screenshots. Carry on with bitmaps, and look at the first sheet: if it is blank or capture reports an `error`, use the fallback in section 6. (Not yet seen in practice; YouTube is never tainted.)

Note `duration`, `fps` (the rate you will read at) and `frameCount` (how many frames that is). `nativeFps: null` means the rate could not be measured, and it reads at 60. To force a rate: `await __wv.setup({fps: 60})`.

## 3. Overview first

`await __wv.overview()` draws 30 evenly spaced frames, 6 per row at 240x135 with the time under each, on a fixed canvas over the page. Take one `computer` screenshot. This gives the arc before the detail.

## 4. Every frame

1. `__wv.capture()` starts the loop and returns at once; it keeps running in the page. For a long video you can pass a range in seconds: `__wv.capture({from: 60, to: 120})`.
2. Poll with `await __wv.progress()` (waits up to 30 seconds, under the tool's 45-second limit, and returns `done`, `total`, `framesPerSec`, `missing`). Repeat until `running` is false. Expect 60 to 90 frames per second of wall time, so a 2-minute video takes about a minute at 30 fps and two at 60. A capture under about 1,800 frames finishes inside one call: `__wv.capture(); await __wv.progress()`.
3. If `missing` is above zero, the sheets show those frames as dark red cells. A few are fine; many mean the network stalled: run `__wv.capture()` again (it redoes the whole range) or a smaller range around them.

Length: everything, always, is the default. Past about 9,000 frames (2.5 minutes at 60 fps, 5 at 30, over 45 sheets) tell the user how many sheets it will be and ask whether they want all of it or a range; then capture in ranges and read each before the next.

## 5. Read the sheets

1. `__wv.sheetCount()`, then for each `i` from 0: `__wv.sheet(i)` and a `computer` screenshot at `scale: 0.7`. Read every sheet, in order. Do not skip ahead.
2. While reading, note per sheet: where the cuts are (a frame that differs completely from the one before), where motion eases (gradual change over several frames, and whether it slows into the end), holds, and what enters, builds, leaves or returns. Use the row times on the left plus the column (each column is 1/60 s, or 1/30 s at 30 fps) to give exact timestamps.
3. For detail, pick up to 6 moments (cuts, peaks, the logo, type) and run `await __wv.detail([t1, t2, t3, t4, t5, t6])`: 480x270 at full quality, 3 by 2. Screenshot it. Repeat with other moments as needed. Use `computer` `zoom` on a region when something is small.

## 6. Fallback: screenshots per frame

When frames cannot be drawn (DRM services such as Netflix, or a draw error), say so to the user, then step through with `await __wv.show(t)` and a `computer` `zoom` on the `region` it returns, at a lower rate: 10 fps for under 30 seconds of video, 5 fps or a range otherwise. Say the rate you used in the report.

## 7. Clean up

`__wv.cleanup()` (removes the canvas, closes every bitmap, stops a running capture), then close the tab you opened with `tabs_close_mcp`. Never close the user's own tabs.

## 8. Report

Describe what the motion does, with timestamps:

- Cuts versus easing: which changes are hard cuts, which are animated, the easing's character (linear, ease out, overshoot), and durations in frames.
- Rhythm: the cut interval, whether it follows a beat, where it speeds up or holds.
- Build and return: how elements enter, accumulate and leave, and whether things return to an origin.
- Color and light: when the palette changes and how (cut or fade).
- Type and logo: how text appears, how long it holds, how the logo lands.
- The arc: the sections of the whole piece and what each does.

When the video is a reference for work (a brand, a design), save the notes where that work lives, and say where.
