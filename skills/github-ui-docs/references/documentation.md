# Documentation (guides, `docs/`, wiki pages)

Docs here are read by developers and designers alike. The same standard as the README applies: short, concrete, and visual wherever an interface is involved.

## Structure of a page

1. Title and one sentence saying what the page helps the reader do.
2. If the page is about a screen, a component or a flow: that screen, component or flow, as an image, right there.
3. The content, as numbered steps or short sections.

## Rules

- One page, one job. If a page explains two unrelated things, split it.
- Steps are numbered. Every step that happens in the UI has its own screenshot, cropped to the part that matters, with the control the reader should use marked (see `screenshots.md` for marking).
- Component or design-system docs show each variant and state (default, hover, disabled, error) as images next to the code that produces them.
- Explain a decision in one line when the reason is not obvious. Skip the history of how the team got there.
- Use a table or a list when comparing options; do not write comparisons as paragraphs.
- Code blocks are copyable and checked against the repo. Do not document a command, flag or prop you have not verified exists.
- Do not pad a page to look thorough. A correct page of ten lines is finished.
- Link to other pages with relative paths. Do not repeat content that lives elsewhere; link to it.

## Keeping docs true

When a change alters a screen that a doc shows, update that doc's image and text in the same change. A doc with an outdated screenshot is worse than no screenshot, because readers trust it.

## Check

- Does the page open with what it is for, then the visual?
- Does every UI step have a screenshot?
- Is anything on the page there only to fill space?
