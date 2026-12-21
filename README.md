# daniel-skills

Skills for Claude Code, by a product designer who builds in code.

## [60fps](skills/60fps)

Watches a video frame by frame, 60 frames for every second, instead of guessing from a few stills.

[![Contact sheet of a short clip: every frame in order, with two hard cuts and a disc that eases to a stop](skills/60fps/docs/images/contact-sheet.png)](skills/60fps)

## [component-preview](skills/component-preview)

Shows a React component's real states, one at a time, with a design tab for changing it live from the app's own tokens.

[![A pricing card in the middle with its button chosen, the list of previews on the left and the design tab on the right](skills/component-preview/docs/preview.png)](skills/component-preview)

## More skills

| Skill | What it does | Needs |
| --- | --- | --- |
| [stitched-screenshot](skills/stitched-screenshot/SKILL.md) | Full-page screenshots of any site, scrolled and stitched into one sharp PNG | Chrome, Node 18+, Python with Pillow, and `npm install` in its folder |
| [macos-screenshot](skills/macos-screenshot/SKILL.md) | Full-resolution screenshots of Mac app windows | macOS with Xcode's command line tools |
| [github-ui-docs](skills/github-ui-docs/SKILL.md) | House rules for READMEs, commits and pull requests that show the UI first | uv, for picking a mark color |

## Install

Copy the skill you want into your skills folder:

```bash
git clone https://github.com/michael-jordan-coder/daniel-skills.git
mkdir -p ~/.claude/skills
cp -R daniel-skills/skills/60fps ~/.claude/skills/
```
