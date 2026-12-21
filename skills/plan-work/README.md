# plan-work

Runs a plan-driven workflow from requirements to stacked PRs. It gathers
requirements from docs or by asking you, then writes and shows the plan in chat.
Choose **Start work** or request changes. Once you approve the plan, each task
goes through the same loop:

implement (`/poteto-mode`) → size gate → verify → `/code-review` → `/simplify` →
re-verify → size gate → commit (`commit-changes`) → push + PR → next task.

Planning takes several passes (map the changes per file, draft, test each task
for atomicity, reread as the reviewer) so that every task is one PR you can
review in one sitting: one intent, one kind of change, at most ~300 changed
lines. [`scripts/check-plan.mjs`](scripts/check-plan.mjs) lints the plan, and
it measures the real diff before review and again before commit. If the task
exceeds its budget, split it and verify and review the first part before it can
ship. A local Git patch preserves the deferred changes for the next task.

Each role runs in a new agent with a clean context: one implements, one verifies,
one reviews and simplifies, and another verifies again. Each gets only
[its brief](references/agent-briefs.md), so nobody judges their own code and
earlier tasks don't crowd later ones. The main session only coordinates. Expect
about four agent runs per task, more when a check fails.

Each task's checks run against the real artifact before review and again after
it, and the evidence is written into the plan file
(`docs/plans/<slug>.md`). Approving the plan authorizes the commits, so tasks
commit without a confirmation prompt; you review each task in its PR. At the end every requirement is traced to
passing checks. The plan file records progress and any deferred patch, so an
interrupted run resumes at the first unchecked task.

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
