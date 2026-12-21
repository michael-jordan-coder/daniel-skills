---
name: stitched-screenshot
description: Capture a sharp, full-page screenshot of any web page by scrolling a normal-size window screen by screen and stitching the screens into one Retina PNG. Use whenever the user asks for a full-page, long, or high-quality screenshot of a website or URL ("צלם את האתר", "full page screenshot of X", "capture this landing page"), especially for marketing sites with scroll animations, sticky sections, lazy images or cookie banners, where one-shot full-page captures come out blank or overlapping. Runs the user's installed Google Chrome headless, so there are no Allow prompts.
---

# Stitched screenshot

One command, run from this skill's folder:

```bash
node "${SKILL_DIR}/scripts/capture.mjs" "<url>"
```

It saves to `~/Pictures/Screenshots/YYYY/MM/<date> <host> full page @2x.png` and prints the path. Open it for the user with `open "<path>"`.

## How it works

1. Opens the page in headless Google Chrome at 1440x900, device pixel ratio 2.
2. Hides common cookie and consent banners (CookieHub, OneTrust, Cookiebot, Usercentrics and others).
3. Scrolls to the bottom once so lazy images and reveal animations mount, then back to the top.
4. Puts sticky elements in their natural place so they appear once instead of on every screen.
5. Scrolls one screen at a time, waits for it to settle, captures it. After the first screen it hides fixed headers and floating widgets so they do not repeat.
6. Stitches the screens with Python Pillow.

## Options

| Option | Default | Use |
|---|---|---|
| second argument | media tree path | Output file |
| `--width` / `--height` | 1440 / 900 | Window size in CSS pixels. 390x844 for a phone view |
| `--dpr` | 2 | 1 for a smaller file, 3 for extra sharpness |
| `--settle` | 1200 | ms to wait on each screen; raise for slow reveal animations |
| `--hide "<selectors>"` | none | Extra elements to hide (a chat bubble, a promo bar) |
| `--css "<css>"` | none | Any extra CSS |
| `--keep-fixed` | off | Keep sticky and fixed elements as the page has them |
| `--max-height` | 40000 | Stop after this many CSS pixels |

## Checking the result

Make a small preview with Pillow and look at it before telling the user it is done: look for a banner stamped mid-page, repeated headings, or blank bands. If a banner shows, find its selector in the live page and pass it with `--hide`.

## Requires

Google Chrome, Node 18+, Python 3 with Pillow (`brew install pillow`). `npm install` once in this folder for playwright-core.
