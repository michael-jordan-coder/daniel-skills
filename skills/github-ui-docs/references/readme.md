# README

A visitor decides in a few seconds whether the project is worth their time. Let them see it.

## Structure

The first thing under the title and the one-line description is an image or GIF of the interface. No badge wall, no table of contents and no paragraphs come before it.

```markdown
# Project name

One sentence: what it is and who it is for.

![Main screen of Project name](docs/images/hero.png)

## Quick start
(the commands to run it)

## What you can do
(main features, each with a small image and one line)
```

Add further sections (configuration, deployment, contributing) only when the project really needs them.

## Images

- See `screenshots.md` for how to capture them.
- Store them in the repo, in `docs/images/` unless the project already has a place, and link with relative paths so they work on every branch and fork.
- Give every image alt text that says what it shows.
- Use a GIF for the hero when the product is about a flow or motion, a still otherwise.
- When a change makes a README image wrong, update the image in the same change.

## Text

- Never let a long stretch of text run without something visual. A section about a screen, a feature or a flow shows it.
- Keep what a reader needs: what it is, what it looks like, how to run it, how to use the main thing.
- Cut history, motivation essays, obvious statements and anything the UI or the code already makes clear.
- Prefer a command the reader can copy over a paragraph explaining the command.
- Only write commands and steps you have checked against the repo (scripts, manifests, config). Do not guess.

## Editing an existing README

Keep what is accurate and already in the house style. Fix the top first: if there is no image under the title, that is the first change. Then cut.

## Check

- Image directly under the title and description?
- No wall of text anywhere?
- Could any sentence be removed without the reader losing something?
