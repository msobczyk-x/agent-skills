---
name: plan-work
description: >-
  Run a plan-driven workflow from requirements to stacked PRs. Gathers requirements
  from docs or by interviewing the user, decomposes the work over several passes into
  atomic tasks that a person can review in one sitting (one intent, one kind of change,
  ~300 changed lines at most, each with runnable checks), gets the plan approved, then
  for each task starts fresh agents that get only that task's context, one per role:
  implements it (with /poteto-mode), verifies it against the real artifact, runs
  /code-review and /simplify, re-verifies, commits it via /commit-changes with no per-task
  prompt, pushes, opens a PR, and moves to the next task. Ends by tracing every
  requirement to evidence. Use when asked to plan and execute work, work through a
  plan task by task, implement docs or a spec as a series of PRs, or run a
  requirements-to-PR workflow.
---

# Plan Work

A loop over an approved plan. Every task goes through the same steps, in order:
implement → size gate → verify → review → simplify → re-verify → size gate → commit → push + PR.
The plan file records progress and the location of any deferred changes, so the
workflow can stop and resume.

After writing a plan, [present it in chat and ask for approval](#present-the-plan-for-approval)
in the same turn. Wait for the user's answer before starting the task loop.

You are the lead: you coordinate and write no task code. The implementer,
verifier, and reviewer are each a new agent with no history, briefed with only
what its job needs. Read [`references/agent-briefs.md`](references/agent-briefs.md)
before starting the first one.

## Skills used

| Step | Skill | Fallback when the host lacks it |
|------|-------|---------------------------------|
| Implement | `/poteto-mode` | implement directly, aimed at the task's checks |
| Review | `/code-review` | [`pragmatic-review`](../pragmatic-review/SKILL.md), then fix its findings |
| Simplify | `/simplify` | [`code-simplify`](../code-simplify/SKILL.md) |
| Commit | [`commit-changes`](../commit-changes/SKILL.md) | none: required |

Name the fallback in the task report when you use one.
Resolve script paths from this skill's directory and run them from the target
repository.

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

## Assumptions
- <a gap you decided without the user, so the approver sees it>

## Tasks
- [ ] T1: <one imperative intent, no "and"> — covers R1
  kind: <refactor|behavior|scaffold|deps|config|docs|test>
  size: ~<changed lines, at most 300> lines · files: <paths>
  review: <what the reviewer should check in this PR>
  context: <files to read first, constraints and decisions the code does not show, or none>
  done when:
  - <check, with the exact command or steps to run it>
  branch: plan/<slug>/t1-<short> · base: <default branch> · PR: —
  evidence:
  - <check> → pass|fail → <command> → <key output>
- [ ] T2: <...> — covers R2
  kind: <...>
  size: ~<...> lines · files: <...>
  review: <...>
  context: <...>
  done when:
  - <...>
  branch: plan/<slug>/t2-<short> · base: plan/<slug>/t1-<short> · PR: —
  evidence:
```

Mark a task `[x]` only once its PR exists, or once the plan records why push or
PR was impossible. The first unchecked task is where the workflow resumes.

## 1. Gather requirements

- If the user named or linked an existing plan file, read it. If they explicitly
  ask you to execute it or resume its approved run, go to step 3. Otherwise,
  [present the plan for approval](#present-the-plan-for-approval).
- If the user pointed at docs (files, URLs, issues), read them all and extract
  the requirements.
- Otherwise interview the user, with a structured question tool when the host has
  one. Ask until the goal, scope, constraints, and how each requirement is
  accepted are known.
- Ask about gaps or contradictions in the docs instead of guessing.

## 2. Write the plan

Spend real effort here: the plan decides what every PR looks like, and a person
reviews each one. Every task must be **atomic**: one intent, one kind of change,
at most ~300 changed lines, lands on its own, checks itself, and reads on its
own.

1. Give every requirement an acceptance outcome a person could observe.
2. Follow every pass in [the decomposition guide](references/decomposition.md)
   to write and lint the plan.
3. [Present the plan for approval](#present-the-plan-for-approval) in the same
   turn.

### Present the plan for approval

1. Link the saved plan and print the plan in chat. Include the goal, requirements
   and their acceptance outcomes, assumptions, and every task in order. Show each
   task's kind, size, files, review focus, checks, and branch and base.
2. After the plan, ask **"Start work on this plan, or would you like changes?"**
   If the host can show the plan before a structured prompt, offer **Start work**
   and **Request changes**. Otherwise, make the question the last line of the
   same chat reply as the plan.
3. Wait for the user's reply. If they request changes, ask for details if needed,
   revise the plan, rerun [`check-plan.mjs`](scripts/check-plan.mjs), and show the
   revised plan with the same question. Explicit approval starts step 3 and
   authorizes each task's commits and any size-gate split.

## 3. Run each task

After the user has approved the plan or explicitly directed you to execute an
existing plan, take the first unchecked task and run these steps in order.

1. **Branch.** `git switch -c <branch> <base>`. If the branch already exists,
   switch to it and carry on from the evidence the plan already holds.
   If the task has a deferred patch, follow the restore steps in
   [Split an oversized task](references/decomposition.md#split-an-oversized-task)
   before launching its implementer.
2. **Implement.** Start an implementer with this task's brief. It works in
   `/poteto-mode` and does no work that belongs to a later task.
3. **Size gate.** Run `scripts/check-plan.mjs --diff <base> --exclude <plan>`.
   It counts the task's changed lines, committed or not, without the plan file,
   lockfiles, generated directories, or binaries. If the result has
   `"over": true`, follow
   [Split an oversized task](references/decomposition.md#split-an-oversized-task)
   and repeat the gate before verifying the first part. If the checker fails
   without a result, resolve the error before continuing.
4. **Verify before review.** Start a verifier. It runs every "done when" check
   against the real artifact and edits nothing. Write each result into the task's
   `evidence:` list. On a fail, start a new implementer with the failing check and
   its output, rerun the size gate, then start a new verifier. Review starts only
   when the current diff fits the budget and every check passes.
5. **Review.** Start a reviewer. It runs `/code-review` on the task's diff and
   fixes the confirmed findings.
6. **Simplify.** The same reviewer then runs `/simplify` on the task's diff.
7. **Re-verify.** Start a new verifier on the same checks, because the fixes from
   review and simplify can change behavior. Update the evidence. Handle a fail as
   in step 4.
8. **Final size gate and commit.** Rerun step 3 on the diff you are about to
   commit. If you split it, start again with verification and review of the
   first part before committing. Show a short task report with the task's goal,
   covered requirements, final measured diff size, checks and evidence, any
   split or fallback skill used, and anything left unverified. Run
   `commit-changes` on the task's diff, including the plan file in T1's commits.
   The plan approval authorizes the commit.
9. **Push and open the PR.** `git push -u origin <branch>`, then
   `gh pr create --base <base>` when a GitHub remote and `gh` are available. The
   PR body opens with the task's goal, then its `review:` line so the reviewer
   knows where to look, then its checks and evidence, and links
   the previous task's PR. If push or PR creation is impossible, write why into
   the task's line and continue.
10. **Record.** Mark the task `[x]`, fill in `PR:`, and go to the next unchecked task.

## 4. Stop conditions

Stop, update the plan file, and report where the workflow stands when:

- a check still fails after two fix attempts, before or after review;
- review finds a problem you cannot fix within the task's scope;
- a task is still over the size budget after one split;
- a commit, hook, or push fails.

Never force-push, merge a PR, use `--no-verify`, or rewrite history.

## 5. Verify the whole workflow

After the last task, on the top branch of the stack:

1. Start a new verifier with every task's checks together. This catches a later
   task breaking an earlier one.
2. Trace each requirement yourself to the tasks that cover it and the checks that passed
   just now. Report a requirement with no passing check as **not done**.

## 6. Final report

- Requirements → covering tasks → evidence → done / not done.
- Tasks → branch → PR URL or the reason there is none.
- Everything that stays unverified, and why.

Then ask the user to confirm the workflow met the goal. If they name a gap, add
tasks for it to the plan and go back to step 3.
