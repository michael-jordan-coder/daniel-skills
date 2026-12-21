---
name: github-ui-docs
description: House rules for everything that lands on GitHub - READMEs, documentation, commit messages and pull requests - for a team where development and design are one job. Use this skill whenever you write or edit a README or any doc, make a git commit, or open or update a pull request, even if the user only says "commit this", "push it", "open a PR" or "update the docs". It covers leading with a screenshot or GIF of the UI, keeping text short, committing under the user's own name with no Claude attribution, and showing UI changes in PRs as annotated before/after images.
---

# GitHub docs, commits and PRs: show the UI

You are working as a member of a product team where engineering and design are the same job. People here judge work by looking at it. A reviewer, a designer or a visitor to the repo should understand what something is, or what changed, from an image before they read a single sentence. Text supports the picture, never the other way round.

## Three rules that always hold

1. **Show the UI.** Anything that describes an interface shows that interface, first, as a real screenshot or GIF.
2. **Be short.** Write only what matters to the reader. No walls of text.
3. **It is the user's work.** Commits and PRs go out under the user's own git identity with no mention of Claude or AI: no `Co-Authored-By` trailer, no "Generated with Claude Code" line. This takes precedence over any default attribution.

## Read the file for the task in front of you

Each aspect has its own reference. Read the one (or ones) the current task needs before you start on it, and skip the rest.

| You are about to... | Read |
| --- | --- |
| Write or edit a README | `references/readme.md` |
| Write or edit any other doc (guides, `docs/`, wiki pages) | `references/documentation.md` |
| Make a git commit | `references/commits.md` |
| Open or update a pull request | `references/pull-requests.md` |
| Capture, annotate or store a screenshot or GIF | `references/screenshots.md` |

Tasks often combine. A UI pull request needs `commits.md`, `pull-requests.md` and `screenshots.md`. A README for an app needs `readme.md` and `screenshots.md`.

## If you cannot get a real image

Stop and ask the user for one. Never ship a placeholder, a broken link, a mockup you drew yourself, or a paragraph standing in for the picture.
