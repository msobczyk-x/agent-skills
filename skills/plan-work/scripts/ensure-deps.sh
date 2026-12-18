#!/usr/bin/env bash
# Check, and with --install add, the skills plan-work depends on.
#   ensure-deps.sh            print {"missing":[...]} as JSON, install nothing
#   ensure-deps.sh --install  install the missing ones globally via npx skills
# Run --install only after the user approves: pstack is a third-party source.
set -euo pipefail

OWN_REPO="msobczyk-x/agent-skills"
OWN_SKILLS=(commit-changes pragmatic-review code-simplify)

# poteto-mode loads its principle-*, unslop, technical-writing, swarm, ... siblings
# by relative path, so the whole pstack folder is one dependency.
PSTACK_REPO="https://github.com/cursor/plugins/tree/main/pstack"
PSTACK_MARKERS=(poteto-mode principle-laziness-protocol unslop technical-writing)

ROOTS=(
  "$HOME/.claude/skills" "$HOME/.codex/skills" "$HOME/.config/opencode/skills" "$HOME/.agents/skills"
  ".claude/skills" ".codex/skills" ".opencode/skills" ".agents/skills"
)

installed() {
  local root
  for root in "${ROOTS[@]}"; do
    [[ -f "$root/$1/SKILL.md" ]] && return 0
  done
  return 1
}

missing_own=()
for s in "${OWN_SKILLS[@]}"; do installed "$s" || missing_own+=("$s"); done

missing_pstack=()
for s in "${PSTACK_MARKERS[@]}"; do installed "$s" || missing_pstack+=("$s"); done

if [[ "${1:-}" != "--install" ]]; then
  all=("${missing_own[@]+"${missing_own[@]}"}" "${missing_pstack[@]+"${missing_pstack[@]}"}")
  printf '{"missing":['
  sep=""
  for s in "${all[@]+"${all[@]}"}"; do printf '%s"%s"' "$sep" "$s"; sep=","; done
  printf ']}\n'
  exit 0
fi

for s in "${missing_own[@]+"${missing_own[@]}"}"; do
  echo "Installing ${s} from ${OWN_REPO} (global)..." >&2
  npx --yes skills add "$OWN_REPO" --skill "$s" --global -y >&2
done

if (( ${#missing_pstack[@]} > 0 )); then
  echo "Installing pstack (poteto-mode and its skills) from cursor/plugins (global)..." >&2
  npx --yes skills add "$PSTACK_REPO" --skill '*' --global -y >&2
fi

echo "Done." >&2
exec "$0"
