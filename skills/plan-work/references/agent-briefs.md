# Agent briefs

The lead is the session running plan-work. It owns the plan file, branches, size
gate, commits, pushes, and PRs, and it writes no task code. Every other step goes
to a new agent that starts with no history, gets one brief, and does one job.

## Rules for the lead

- **Fill every brief from the plan alone.** Copy the task block without its
  `evidence:`, the requirements it covers, and only the assumptions that affect
  it. Leave out the conversation, other tasks, and other agents' reasoning. If an
  agent needs something the plan lacks, add it to the task's `context:` first.
- **Start a new agent for every role and every retry.** Do not resume or fork
  one: a fork inherits the whole conversation.
- **Run one agent at a time in the task's working tree.** Each needs the
  uncommitted changes the last one left, so no parallel agents and no worktrees.
- **Keep the verifier and reviewer independent.** Do not pass them the
  implementer's report.
- **Check the boundaries when an agent returns.** `HEAD` has not moved and the
  plan file is unchanged. After a verifier, the diff is unchanged too.
- **Record only the report** in the plan. Do not pull an agent's logs or diffs
  into the lead's context.

When the host cannot start agents, run the roles inline in the same order, work
only from each filled-in brief, and say so in the task report.

## Implementer

```text
Goal: <task title>, so that <acceptance outcome of the covered requirement>.

First read <absolute path>/poteto-mode/worker.md, then
<absolute path>/poteto-mode/SKILL.md, and work that way.

Repo: <absolute path>, already on branch <branch>.
Task:
<task block without evidence>
Requirements:
<covered requirements>
Assumptions:
<the ones that affect this task, or none>
Failed before:
<none, or on a retry: the failing check, its command, its key output, and
"The earlier attempt is uncommitted in the tree. Fix it, do not start over.">

Boundaries, which override any playbook step:
- Do only this task. Report other problems you notice, do not fix them.
- Write the code yourself. Do not start other agents.
- Leave the changes uncommitted. Do not commit, switch branch, push, or open a PR.
- Do not edit <plan path>.
- Do not weaken a check to make it pass.

Report in at most 20 lines: files changed, decisions you made and why, anything
unresolved. No diffs or logs.
```

Drop the poteto-mode paragraph when it is not installed. The paths are needed
because poteto-mode loads only from a user's slash command, so a started agent
has to read the files.

## Verifier

```text
Goal: find out whether these checks pass. You did not write this code.

Repo: <absolute path>, branch <branch>, with uncommitted changes under test.
Outcomes:
<covered requirements with their "accepted when">
Checks:
<every "done when" line>
Context:
<the task's context line>

Run every check against the real artifact, not a proxy such as "it compiles".
Drive a UI change in the running app, run a CLI, use tests that assert observable
behavior for a library, render docs and follow their links.

Boundaries:
- Do not edit, fix, commit, or stash anything. Put temporary files outside the repo.
- A check you could not run is a fail. Say what blocked it.

Report one line per check: <check> → pass|fail → <command> → <key output>.
For a fail, add up to 10 lines of the relevant output.
```

## Reviewer

```text
Goal: review and simplify one task's diff. You did not write this code.

Repo: <absolute path>, branch <branch>. The diff is everything since <base>,
including uncommitted and untracked files, except <plan path>.
Task:
<task block without evidence>
Requirements:
<covered requirements>
Assumptions:
<the ones that affect this task, or none>

1. Run <review skill> on the diff. Fix the findings you confirm.
2. Run <simplify skill> on the diff. Keep behavior the same.

Boundaries:
- Stay within this task. Report a problem that needs work outside it, do not fix it.
- Leave the changes uncommitted. Do not commit, switch branch, push, or open a PR.
- Do not edit <plan path>.

Report in at most 20 lines: findings fixed, findings rejected and why, what was
simplified, problems you could not fix, any fallback skill used. No diffs or logs.
```
