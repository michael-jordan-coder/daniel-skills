# Screenshots and GIFs

Everything else in this skill depends on real images of the real interface, so get them properly.

## Capturing

- Run the app. Find out how from `package.json` scripts, a Makefile or the project's run instructions.
- Capture with whatever the session has: Playwright, a browser or Chrome DevTools MCP server, or a simulator screenshot command for mobile apps.
- Show a realistic state: seeded or sample data. Not an empty screen, not a loading spinner, not lorem ipsum, unless that state is the subject.
- Never show real customer data, secrets, tokens or personal details. Use sample data.
- Use a fixed viewport so images are comparable: 1440x900 for desktop and 390x844 for mobile, unless the project says otherwise. Capture at 2x device scale so the result is sharp.
- Crop to what matters. A whole-page capture for a change to one button hides the change.
- If the app has light and dark themes and the change affects both, capture both.

## Still or GIF

- Still image (PNG) for a screen, a layout or a component.
- GIF or short video for motion or a flow: an animation, a drag, a multi-step interaction.
- Keep GIFs under about 10 seconds and 5 MB. Record only the interaction, with no dead time at the start or the end.

## Before and after pairs

The two images must differ only by the change.

- Capture "before" from the base branch and "after" from the working branch. A `git worktree` for the base branch avoids disturbing uncommitted work.
- Same URL, viewport, data, theme, scroll position and interaction state for both.
- Same crop, so the two images line up side by side.

## Marking changes

Reviewers should find each change without searching.

- Pick the mark color from the screenshot itself, never a fixed one. Run the script in this skill's `scripts/` folder on the final, cropped images:

  ```bash
  uv run <skill folder>/scripts/mark_color.py before.png after.png
  ```

  It prints the color farthest from everything in the images, and the text color for badges. Pass "before" and "after" together so the pair shares one color. Light and dark captures are separate runs.
- Draw a 3px outline in that color around each changed area.
- Number each box with a small badge filled with the same color, at its top-left corner. Use the same number for the same area on "before" and "after".
- Two ways to do it:
  - Get each element's bounding box from the browser tool and draw the boxes on the image with ImageMagick or Pillow.
  - Add a temporary outline to the elements in the page and then capture. Never commit that styling.
- Do not cover the thing you are pointing at. Boxes go around, not over.
- For a doc step, mark only the one control the reader should use.

## Storing

| Used in | Location | Linked by |
| --- | --- | --- |
| README and docs | `docs/images/` (or the project's existing place) | relative path |
| Pull request | `.github/pr-assets/<branch-name>/` | absolute URL with commit SHA (see `pull-requests.md`) |

- Name files for what they show: `settings-after.png`, `checkout-flow.gif`. Not `screenshot1.png`.
- Compress PNGs when a tool is available (`oxipng`, `pngquant`) and keep each image well under 1 MB where possible.
- Every image gets alt text that says what it shows.

## If you cannot capture

If the app will not run, needs credentials you do not have, or no capture tool is available: stop and ask the user for a screenshot, saying exactly which screen and state you need. Never substitute a placeholder, a broken link, a mockup you drew yourself, or a text description.
