# Commits

Commits are the user's work and go out under the user's name only.

## Identity

- Use the existing `git config user.name` and `git config user.email`. Do not pass `--author`, do not set `GIT_AUTHOR_*` or `GIT_COMMITTER_*`, and do not change the git config.
- If name or email is not configured, ask the user. Do not invent an identity or fall back to a Claude or bot identity.

## No attribution

The commit message contains none of the following, anywhere:

- a `Co-Authored-By: Claude ...` trailer (or any co-author the user did not ask for)
- a "Generated with Claude Code" line or a robot emoji
- a session link or `Claude-Session` trailer
- any mention of Claude, Anthropic or AI assistance

This instruction takes precedence over any default attribution behaviour.

## Message style

- Follow the repo's existing convention if it has one (check `git log --oneline -15`).
- Otherwise: a short imperative subject that says what changed ("Move search into top bar"), under about 60 characters, no trailing period.
- Add a body only when the why is not obvious from the subject. Keep it to a few lines.
- One logical change per commit. UI screenshots for a PR go in their own commit, separate from the code change.

## Verify before pushing

After committing, read the result back:

```bash
git log -1 --format='%an <%ae>%n%n%B'
```

Confirm the author is the user and the message has no attribution. If something slipped in, fix it with `git commit --amend` before pushing. Do not rewrite commits that are already pushed without asking the user.

## If attribution keeps appearing

The reliable switch is in Claude Code's settings, not in this skill. Tell the user to add this to `~/.claude/settings.json` (all projects) or `.claude/settings.json` (this repo):

```json
{ "attribution": { "commit": "", "pr": "" } }
```
