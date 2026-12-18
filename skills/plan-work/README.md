# plan-work

Runs a plan-driven workflow from requirements to stacked PRs. It gathers
requirements from docs or by asking you, writes a task plan with runnable checks,
and once you approve it runs every task through the same loop:

implement (`/poteto-mode`) → verify → `/code-review` → `/simplify` → re-verify →
commit (`commit-changes`) → push + PR → next task.

Each task's checks run against the real artifact before review and again after
it, and the evidence is written into the plan file
(`docs/plans/<slug>.md`). Approving the plan authorizes the commits, so tasks
commit without a confirmation prompt; you review each task in its PR. At the end every requirement is traced to
passing checks. The plan file holds all state, so an interrupted run resumes at
the first unchecked task.

Requires [`commit-changes`](../commit-changes/) and
[pstack](https://github.com/cursor/plugins/tree/main/pstack) (`poteto-mode` and
the skills it loads). Uses the host's `/code-review` and `/simplify`, and falls
back to [`pragmatic-review`](../pragmatic-review/) and
[`code-simplify`](../code-simplify/) when the host lacks them. Every run starts by
checking these and, once you approve, installs the missing ones globally. To
install them yourself up front:

```bash
npx skills add msobczyk-x/agent-skills --skill plan-work --global
bash ~/.agents/skills/plan-work/scripts/ensure-deps.sh --install
```

PRs need `gh` and a GitHub remote. Without them the run
still commits and records why there is no PR.

Portable [Agent Skill](https://agentskills.io): works in Claude Code, Codex, and
OpenCode. Symlink this directory into each tool's skills path:

```bash
ln -s "$PWD/plan-work"  ~/.claude/skills/plan-work            # Claude Code (+ OpenCode reads this too)
ln -s "$PWD/plan-work"  ~/.codex/skills/plan-work             # Codex
ln -s "$PWD/plan-work"  ~/.config/opencode/skills/plan-work   # OpenCode (optional; already covered by ~/.claude/skills)
```

Then invoke it as `/plan-work` (or let the agent auto-load it by description).
