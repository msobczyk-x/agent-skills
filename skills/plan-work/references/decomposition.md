# Decomposing work into atomic tasks

The plan decides what every PR looks like, and a person reviews each one. Take
your time here. A task is **atomic** when a reviewer can read its PR in one
sitting and judge it without opening any other PR.

Work through the passes in order. Do not show the plan before pass 6.

## Pass 1: map

Read the code each requirement touches before you group anything. List every
concrete change at file level, each with an estimate of the lines it changes:

```text
R1  src/format.ts     new, move formatters out of list.ts   ~60
R1  src/list.ts       call format.ts                        ~20
R1  src/cli.ts        parse --json, pass to list            ~40
R1  test/list.test.ts JSON output cases                     ~60
```

A change you cannot place on a file is not understood yet. Read more code.

## Pass 2: draft

Group the changes into tasks and order them by dependency, not by requirement
order: a fix, refactor, or helper that a later task leans on goes first. Each
task gets every field of the plan template: `kind`, `size`, `review`,
`context`, `done when`, branch and base. Write every gap you had to decide yourself under
`## Assumptions`.

## Pass 3: atomicity test

Every task must pass every rule. Split a task that fails one.

| Rule | Passes when |
|------|-------------|
| One intent | The title is one imperative sentence with no "and" or "&". Rewording two intents to dodge the word still fails. |
| One kind | `kind` is exactly one of `refactor`, `behavior`, `scaffold`, `deps`, `config`, `docs`, `test`. A refactor or move never shares a task with a behavior change. Tests that prove a change ship in that change's task; `test` is for test-only tasks. |
| Fits the budget | `size` is at most ~300 changed lines, not counting lockfiles and generated files. |
| Lands alone | With only this task and the ones before it merged, the default branch builds and its tests pass. |
| Checks itself | At least one `done when` check runs against this task's own result and names the test cases or the command and its expected output. "`npm test` passes" alone is a proxy. |
| Reads alone | The `review` line names what to look at, and a reviewer can judge the PR without context from a later one. |
| Briefs alone | A new agent holding only the task block and its requirements could do it without asking. Whatever else it needs, from this conversation or from an earlier task, is in `context`. |

### Split patterns

- **Prepare, then change.** A refactor that makes the change easy goes first, and the behavior change follows.
- **Shape, then feature.** Types, schemas, or scaffolding land before the code that uses them.
- **Dependencies alone.** A dependency bump or new package is its own task.
- **Mechanical edits alone.** A rename or move done by a script is its own task, and the script ships in the PR so the reviewer can rerun it.
- **Test, then fix.** For a bug, a task with the failing test (marked expected-fail or skipped) can come before the fix when the fix is large.
- **Behind a flag.** A feature too big for one task is built across several tasks behind a flag that is off until the last one.

## Pass 4: reviewer read

Reread the whole plan as the reviewer, one PR at a time, in order.

- Split a task when its PR only makes sense after reading a later one.
- Merge a task that cannot be checked or understood on its own into its
  neighbour. Atomic does not mean microscopic: a one-line PR with no check of
  its own is noise.
- Read each task block as the agent that gets nothing else, and add what is
  missing to its `context`.
- Check the order proves itself: subtraction before reshaping, baseline before
  change.

Repeat passes 3 and 4 until a full read changes nothing.

## Pass 5: lint

Write the plan file first; the lint reads it from disk. Running it during pass
3 as well is fine.

```bash
node scripts/check-plan.mjs <plan.md>
```

It prints `{"ok":bool,"findings":[...]}` and exits 1 on findings. It checks the
fields, the title rule, the size budget (`--budget N` to override), the
requirement coverage, and the branch stack. Fix the plan until it is clean. The
lint cannot judge "lands alone", "reads alone", or "briefs alone": pass 4 covers
those.

## Pass 6: present

Show the plan with each task's `kind`, `size`, and `review` line visible, so
the user approves the PRs they will review, not just the goals.

## Split an oversized task

1. Replace the task with `T<n>a` and `T<n>b`. Keep the current branch for A,
   base B on A, and update the next task's base to B. Give both parts their own
   checks and size estimates, clear evidence for the original diff, and lint the
   new plan.
2. From the target repo root, stage the full change with
   `git add -A -- <task paths>`. Record the `git write-tree` output in the plan as
   `<full tree>` until the patch is saved. Name the task paths explicitly, including new files and both
   sides of a rename. Leave the plan and unrelated changes out of the selection.
   Reset only that staging with `git restore --staged -- <task paths>`.
3. Stage only A. Use `git add -p` to select or edit hunks in a shared file, or
   put its A version in the working tree and stage it. If you edited the working
   tree to stage A, restore the full content of those paths with
   `git restore --source=<full tree> --worktree -- <edited paths>`. Record the
   new `git write-tree` output as `<A tree>`.
4. Choose a new patch path under the directory returned by
   `git rev-parse --absolute-git-dir`. Save B with
   `git diff --no-ext-diff --no-textconv --binary --full-index <A tree> <full tree> -- <task paths> > <patch>`.
   Record the patch path in B's `context:`.
   Run `git apply --reverse --check <patch>` and, on success,
   `git apply --reverse <patch>`. A stays in the worktree and index, and the
   patch holds B's changes, including files introduced by B. If the check
   fails, keep the patch and resolve the discrepancy before making further
   changes.
5. On B's branch, run `git apply --check <patch>` and then `git apply <patch>`.
   If A changed during review and the check fails, use the saved patch to
   reconcile B with the reviewed A. On resume, inspect the task diff before
   applying a pending patch again. Once B's changes are in the tree, record that
   in B's `context:` so the implementer starts from the restored work. Keep the
   patch until B is recorded as complete.

Leave committed changes in A. If A still exceeds the budget after the split,
record the blocker and stop without rewriting the branch.
