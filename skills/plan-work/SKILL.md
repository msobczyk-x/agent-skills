---
name: plan-work
description: Run a plan-driven workflow from requirements to stacked PRs. Gathers requirements from docs or by interviewing the user, writes an approved task plan with runnable checks, then for each task implements it (with /poteto-mode), verifies it against the real artifact, runs /code-review and /simplify, re-verifies, commits it via /commit-changes with no per-task prompt, pushes, opens a PR, and moves to the next task. Ends by tracing every requirement to evidence. Use when asked to plan and execute work, work through a plan task by task, implement docs or a spec as a series of PRs, or run a requirements-to-PR workflow.
---

# Plan Work

A loop over an approved plan. Every task goes through the same steps, in order:
implement → verify → review → simplify → re-verify → commit → push + PR.
The plan file is the only state, so the workflow can stop and resume at any point.

## Skills used

| Step | Skill | Fallback when the host lacks it |
|------|-------|---------------------------------|
| Implement | `/poteto-mode` | implement directly, aimed at the task's checks |
| Review | `/code-review` | [`pragmatic-review`](../pragmatic-review/SKILL.md), then fix its findings |
| Simplify | `/simplify` | [`code-simplify`](../code-simplify/SKILL.md) |
| Commit | [`commit-changes`](../commit-changes/SKILL.md) | none: required |

Name the fallback in the task report when you use one.

## 0. Check dependencies

Before step 1, run [`scripts/ensure-deps.sh`](scripts/ensure-deps.sh). It prints
`{"missing":[...]}` and installs nothing. This repo's skills (`commit-changes`,
`pragmatic-review`, `code-simplify`) and pstack (`poteto-mode` with its
principle and writing skills, from `cursor/plugins`) are the dependencies.

- Nothing missing: go to step 1.
- Something missing: list it and ask once to install it. pstack is a third-party
  source, so never install without a yes. On yes, run
  `scripts/ensure-deps.sh --install`, which installs globally with `npx skills`
  and prints the check again. On no, continue with the fallbacks above, except
  for `commit-changes`: without it, stop.

## The plan file

Default path `docs/plans/<slug>.md` in the target repo, or the path the user names.

```markdown
# <goal>
Source: <doc paths, URLs, or "user interview">

## Requirements
- R1: <requirement> — accepted when: <observable outcome>

## Tasks
- [ ] T1: <one change that fits one PR> — covers R1
  done when:
  - <check, with the exact command or steps to run it>
  branch: plan/<slug>/t1-<short> · base: <default branch> · PR: —
  evidence:
  - <check> → pass|fail → <command> → <key output>
- [ ] T2: <...> — covers R2
  done when:
  - <...>
  branch: plan/<slug>/t2-<short> · base: plan/<slug>/t1-<short> · PR: —
  evidence:
```

Mark a task `[x]` only once its PR exists, or once the plan records why push or
PR was impossible. The first unchecked task is where the workflow resumes.

## 1. Gather requirements

- If the user named or linked an existing plan file, go to step 3 and resume.
- If the user pointed at docs (files, URLs, issues), read them all and extract
  the requirements.
- Otherwise interview the user, with a structured question tool when the host has
  one. Ask until the goal, scope, constraints, and how each requirement is
  accepted are known.
- Ask about gaps or contradictions in the docs instead of guessing.

## 2. Write the plan

1. Give every requirement an acceptance outcome a person could observe.
2. Split the work into small tasks. Each task fits one PR, covers named
   requirements, and has runnable "done when" checks taken from those outcomes.
   A task without a runnable check is not ready: split or sharpen it.
3. Order the tasks so each one builds on the ones before. PRs stack: T1 bases on
   the default branch, and every later task bases on the previous task's branch.
4. Write the plan file and show it to the user. Get explicit approval before any
   code changes. That approval also authorizes every task's commits, so the
   workflow never asks to confirm a commit.
5. Commit the plan file as part of T1's commits, not on its own.

## 3. Run each task

Take the first unchecked task and run these steps in order. Do not skip or
reorder them.

1. **Branch.** `git switch -c <branch> <base>`. If the branch already exists,
   switch to it and carry on from the evidence the plan already holds.
2. **Implement** with `/poteto-mode`, scoped to this task's description and its
   "done when" checks. Do no work that belongs to a later task.
3. **Verify before review.** Run every "done when" check against the real
   artifact, not a proxy such as "it compiles". Match the check to the change:
   drive a UI change in the running app, run a CLI, use tests that assert
   observable behavior for a library, and render docs and follow their links.
   Write each result into the task's `evidence:` list. On a fail, fix it and
   verify again. Review starts only when every check passes.
4. **Review.** Run `/code-review` on the task's diff and fix the confirmed findings.
5. **Simplify.** Run `/simplify` on the task's diff.
6. **Re-verify.** Run the same checks again, because the fixes from review and
   simplify can change behavior. Update the evidence. Fix any regression, then
   verify again.
7. **Commit.** Show a short task report: what the task set out to do, the
   requirements it covers, each check with its result and evidence, any fallback
   skill used, and anything left unverified. Then run `commit-changes` on the
   task's diff. It commits without asking; do not add a confirmation prompt of
   your own. The user steers through the PR and the final report instead.
8. **Push and open the PR.** `git push -u origin <branch>`, then
   `gh pr create --base <base>` when a GitHub remote and `gh` are available. The
   PR body opens with the task's goal, lists its checks and evidence, and links
   the previous task's PR. If push or PR creation is impossible, write why into
   the task's line and continue.
9. **Record.** Mark the task `[x]`, fill in `PR:`, and go to the next unchecked task.

## 4. Stop conditions

Stop, update the plan file, and report where the workflow stands when:

- a check still fails after two fix attempts, before or after review;
- review finds a problem you cannot fix within the task's scope;
- a commit, hook, or push fails.

Never force-push, merge a PR, use `--no-verify`, or rewrite history.

## 5. Verify the whole workflow

After the last task, on the top branch of the stack:

1. Run every task's checks again together. This catches a later task breaking an
   earlier one.
2. Trace each requirement to the tasks that cover it and the checks that passed
   just now. Report a requirement with no passing check as **not done**.

## 6. Final report

- Requirements → covering tasks → evidence → done / not done.
- Tasks → branch → PR URL or the reason there is none.
- Everything that stays unverified, and why.

Then ask the user to confirm the workflow met the goal. If they name a gap, add
tasks for it to the plan and go back to step 3.
