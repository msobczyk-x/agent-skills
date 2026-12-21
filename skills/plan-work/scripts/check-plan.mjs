#!/usr/bin/env node
// Lint a plan-work plan file, or measure the current task's diff against the size budget.
//   check-plan.mjs <plan.md> [--budget N]
//   check-plan.mjs --diff <base> [--budget N] [--exclude <path>]...
// Prints JSON to stdout; exits 1 when the plan has findings or the diff is over budget.
import { lstatSync, readFileSync, readlinkSync, realpathSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { basename, dirname, join, relative, resolve, sep } from "node:path";

const KINDS = ["refactor", "behavior", "scaffold", "deps", "config", "docs", "test"];
const LOCKFILES = /(^|\/)(package-lock\.json|pnpm-lock\.yaml|npm-shrinkwrap\.json|go\.sum|[^/]*\.lock)$/;
const GENERATED_DIRS = /(^|\/)(dist|build|vendor|node_modules)\//;

const args = process.argv.slice(2);
const budgetAt = args.indexOf("--budget");
const budget = budgetAt === -1 ? 300 : Number(args.splice(budgetAt, 2)[1]);
if (!Number.isFinite(budget) || budget <= 0) fail("--budget needs a positive number");
const excludes = [];
for (let i = args.indexOf("--exclude"); i !== -1; i = args.indexOf("--exclude")) {
  const [, path] = args.splice(i, 2);
  if (!path) fail("--exclude needs a path");
  excludes.push(path);
}

if (args[0] === "--diff") {
  if (!args[1]) fail("usage: check-plan.mjs --diff <base> [--budget N] [--exclude <path>]...");
  try {
    measureDiff(args[1], excludes);
  } catch (error) {
    fail(error.message);
  }
} else if (args[0]) {
  lintPlan(args[0]);
} else {
  fail("usage: check-plan.mjs <plan.md> | --diff <base>  [--budget N]");
}

function fail(message) {
  console.error(message);
  process.exit(2);
}

function lintPlan(path) {
  const lines = readFileSync(path, "utf8").split("\n");
  const requirements = [];
  const tasks = [];
  let task = null;
  let inDoneWhen = false;

  for (const line of lines) {
    const req = line.match(/^- (R\d+):/);
    if (req) requirements.push(req[1]);

    const head = line.match(/^- \[[ xX]\] (T[\w.-]+):\s*(.*)$/);
    if (head) {
      const [title, covers = ""] = head[2].split(/\s+—\s+covers\s+/);
      task = { id: head[1], title: title.trim(), covers: covers.match(/R\d+/g) ?? [], checks: 0 };
      tasks.push(task);
      inDoneWhen = false;
      continue;
    }
    if (!task) continue;
    if (/^\S/.test(line)) {
      task = null;
      continue;
    }

    const field = line.match(/^\s+(kind|size|review|context|done when|branch|evidence):\s*(.*)$/);
    if (field) {
      inDoneWhen = field[1] === "done when";
      if (field[1] === "branch") {
        const parts = field[2].match(/^([^:\s·]+)\s*·\s*base:\s*([^:\s·]+)(?:\s*·\s*PR:.*)?\s*$/);
        [, task.branch, task.base] = parts ?? [];
      } else if (!inDoneWhen) {
        task[field[1]] = field[2].trim();
      }
      continue;
    }
    if (inDoneWhen && /^\s+- \S/.test(line)) task.checks++;
  }

  const findings = [];
  const add = (taskId, rule, message) => findings.push({ task: taskId, rule, message });

  if (tasks.length === 0) add(null, "no-tasks", "no tasks found under the '- [ ] T<n>:' format");

  tasks.forEach((t, i) => {
    if (/\band\b|&/i.test(t.title)) add(t.id, "one-intent", `title joins two intents: "${t.title}"`);
    if (t.covers.length === 0) add(t.id, "covers", "task covers no requirement (add '— covers R<n>')");
    if (!t.kind) add(t.id, "kind", "missing 'kind:'");
    else if (!KINDS.includes(t.kind)) add(t.id, "kind", `kind '${t.kind}' is not one of ${KINDS.join(", ")}`);
    if (!t.review) add(t.id, "review", "missing 'review:' (what the reviewer should check)");
    if (!t.context) add(t.id, "context", "missing 'context:' (what a fresh agent must know, or 'none')");
    if (t.checks === 0) add(t.id, "done-when", "no 'done when' check");

    const size = t.size?.match(/^~(\d+) lines?\s*·\s*files:\s*\S.*$/);
    if (!size) add(t.id, "size", "expected 'size: ~N lines · files: <paths>'");
    else if (Number(size[1]) > budget) add(t.id, "size", `size ${size[1]} lines is over the ${budget}-line budget: split it`);

    if (!t.branch || !t.base) add(t.id, "branch", "expected 'branch: … · base: …'");
    else if (i > 0 && tasks[i - 1].branch && t.base !== tasks[i - 1].branch) {
      add(t.id, "stack", `base '${t.base}' should be the previous task's branch '${tasks[i - 1].branch}'`);
    }
  });

  const covered = new Set(tasks.flatMap((t) => t.covers));
  for (const r of requirements) if (!covered.has(r)) add(null, "coverage", `${r} is covered by no task`);

  console.error(`${tasks.length} tasks, ${requirements.length} requirements, ${findings.length} findings`);
  console.log(JSON.stringify({ ok: findings.length === 0, findings }, null, 2));
  process.exit(findings.length === 0 ? 0 : 1);
}

function realDirectory(path) {
  try {
    return realpathSync(path);
  } catch (error) {
    if (error.code !== "ENOENT" && error.code !== "ENOTDIR") throw error;
    const parent = dirname(path);
    return parent === path ? path : join(realDirectory(parent), basename(path));
  }
}

function measureDiff(base, excludes) {
  const top = execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).replace(/\n$/, "");
  const root = realpathSync(top);
  const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8" });
  const excludePaths = new Set(excludes.map((path) => {
    const absolute = resolve(path);
    const canonical = join(realDirectory(dirname(absolute)), basename(absolute));
    return relative(root, canonical).split(sep).join("/");
  }));
  const skipPath = (file) => excludePaths.has(file) || LOCKFILES.test(file) || GENERATED_DIRS.test(file);
  const mergeBase = git("merge-base", base, "HEAD").trim();

  const counted = [];
  const excluded = [];

  // With -z, a rename has an empty name field followed by the old and new paths.
  const rows = git("diff", "--numstat", "-z", mergeBase, "--").split("\0");
  for (let i = 0; i < rows.length - 1; i++) {
    const [, added, removed, name] = rows[i].match(/^([^\t]+)\t([^\t]+)\t([\s\S]*)$/);
    if (!name) i += 2;
    const file = name || rows[i];
    if (added === "-" || skipPath(file)) excluded.push(file);
    else counted.push({ file, lines: Number(added) + Number(removed) });
  }
  for (const file of git("ls-files", "-z", "--others", "--exclude-standard").split("\0").filter(Boolean)) {
    if (skipPath(file)) {
      excluded.push(file);
      continue;
    }

    const path = resolve(root, file);
    const content = lstatSync(path).isSymbolicLink() ? readlinkSync(path, { encoding: "buffer" }) : readFileSync(path);
    if (content.subarray(0, 8000).includes(0)) excluded.push(file);
    else {
      const text = content.toString("utf8").split("\n");
      counted.push({ file, lines: text.length - Number(text.at(-1) === "") });
    }
  }
  const lines = counted.reduce((sum, f) => sum + f.lines, 0);
  const over = lines > budget;

  console.error(`${lines} changed lines across ${counted.length} files (budget ${budget})${over ? ": over budget" : ""}`);
  console.log(JSON.stringify({ lines, budget, over, files: counted, excluded }, null, 2));
  process.exit(over ? 1 : 0);
}
