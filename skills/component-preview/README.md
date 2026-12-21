# Component preview

A Claude Code skill that builds preview pages for a React component's states: the real component, imported from source with the app's own styles, one state at a time, in one shared shell served by the project's own dev server.

![The previews page: the previews on the left, a pricing card in the middle with its button chosen, and the design tab on the right showing the button's props, size, layout, radius, fill and text as the app's tokens](docs/preview.png)

- **Left:** every preview in the project, by the component file it shows.
- **Middle:** the component in one state, at the whole stage or a chosen width (375, 768, 1280, or dragged).
- **Right, States:** the component's states, its background, and light or dark.
- **Right, Design:** choose an element as in Figma and change its size (Fixed, Hug, Fill), layout, alignment, radius, fill, text and component props from the app's own tokens, live. Copy hands the changes to the agent to write in the code.

How the skill works and what it writes into a project are in [SKILL.md](SKILL.md). The setup for each build (Vite, Electron, Next.js, others) is in [`references/`](references/), and the shell, with the files a Next.js project adds, is in `assets/`.

## Install

```bash
git clone https://github.com/michael-jordan-coder/daniel-skills.git
mkdir -p ~/.claude/skills
cp -R daniel-skills/skills/component-preview ~/.claude/skills/
```

Then ask Claude Code to preview a component ("show me all the states of the sidebar").
