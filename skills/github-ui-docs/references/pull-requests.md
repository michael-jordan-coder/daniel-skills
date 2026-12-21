# Pull requests

A PR here is a design review as much as a code review. A reviewer should see what changed in the interface before opening a single file.

Write the PR as the user, in first person, with no Claude or AI attribution or footer in the title or the body (same rule as `commits.md`).

## Does this PR touch the UI?

Check the diff. Components, styles, templates, copy, icons, layout, theme tokens and anything else that changes what a user sees all count.

- **Yes:** the PR shows the UI and shows exactly what changed. Follow everything below.
- **No:** keep the "UI" section in the body with one line, "No visual changes", so reviewers know it was considered.

## Before and after

1. Capture "before" from the base branch and "after" from the PR branch, following `screenshots.md`. Same page, viewport, data and state, so the only difference is the change.
2. Mark every changed area on both images with a numbered box (see "Marking changes" in `screenshots.md`). Use the same numbers on "before" and "after".
3. Under the images, write one line per number: what changed and, when it was a decision, why.
4. If the change affects several screens, states (hover, empty, error, loading) or breakpoints, add a before/after row for each one that matters.
5. For motion or an interaction, use a GIF of the new behaviour, and one of the old behaviour if it helps the comparison.
6. For a brand-new screen there is no "before": show the new screen and mark its main parts.

## Body template

```markdown
## What changed
One or two sentences.

## UI
| Before | After |
| --- | --- |
| ![before](URL) | ![after](URL) |

1. Header - search moved into the top bar so it is reachable from every page.
2. Card - padding reduced from 24px to 16px to fit three per row.

## How to test
Short steps.
```

Keep the title short and specific ("Move search into top bar"), in the repo's convention if it has one. Do not add sections that have nothing in them.

## Getting images into the PR

Relative paths do not render in PR descriptions, so images need absolute URLs.

1. Commit the PR images to the branch under `.github/pr-assets/<branch-name>/`, in their own commit.
2. Link them by commit SHA so later pushes do not break them:

   `https://github.com/OWNER/REPO/blob/COMMIT_SHA/.github/pr-assets/BRANCH/after.png?raw=true`

3. After creating or updating the PR, check that the images actually render (`gh pr view --web`, or load the image URLs).

If the images do not render, or the user prefers not to commit PR images to the repo, give the user the image files and the finished body and ask them to drag the images into the description. Do not leave a PR with broken images.

## Keeping the PR current

When later commits change the UI again, re-capture, re-mark, and update the body so the PR always shows the current state.

## Check

- Title and body free of any Claude or AI attribution?
- "UI" section present?
- Before and after captured in the same state?
- Every change boxed, numbered and explained in one line?
- Images rendering in the PR?
