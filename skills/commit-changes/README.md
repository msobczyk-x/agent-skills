# commit-changes

Splits the current git diff into logical commits, each with a Conventional Commit
message and its own files, and creates them right away. It never asks for
confirmation: invoking it is the go-ahead. It follows the same rules as
[`commit-plan`](../commit-plan/): reads the real diff across staged, unstaged, and
untracked changes, stages only the listed files, stops on a failing hook, and never
pushes. Commit messages never carry agent attribution, no `Co-Authored-By` for a bot
and no generated-with line, even when the host tool's own rules demand one. Every
commit it creates is checked afterwards and repaired if something slipped in. A
`Co-Authored-By` naming a real person is still added when you ask for it.

Use `commit-plan` instead when you want to review the grouping before anything is
committed.

Portable [Agent Skill](https://agentskills.io) — works in Claude Code, Codex, and
OpenCode. Symlink this directory into each tool's skills path:

```bash
ln -s "$PWD/commit-changes"  ~/.claude/skills/commit-changes            # Claude Code (+ OpenCode reads this too)
ln -s "$PWD/commit-changes"  ~/.codex/skills/commit-changes             # Codex
ln -s "$PWD/commit-changes"  ~/.config/opencode/skills/commit-changes   # OpenCode (optional; already covered by ~/.claude/skills)
```

Then invoke it as `/commit-changes` (or let the agent auto-load it by description).
You can exclude files or scope the commits to a specific directory in your request.
