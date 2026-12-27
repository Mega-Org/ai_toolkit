#!/bin/bash
# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 Magdy Ebrahim
# Opt-in: install base-code protection into the current app. Safe to rerun.
# It never writes ai_docs/protected-paths.txt; /protect-base does, after asking.
# --git-check also turns on the commit check for this clone.
set -euo pipefail

SRC="ai_toolkit/templates/protect"
GIT_CHECK=0
case "${1:-}" in
  "") ;;
  --git-check) GIT_CHECK=1 ;;
  *) echo "usage: install-protect.sh [--git-check]" >&2; exit 1 ;;
esac

[ -d "$SRC" ] || { echo "❌ $SRC not found. Run this from the app root."; exit 1; }
command -v python3 >/dev/null 2>&1 || { echo "❌ python3 is required."; exit 1; }

mkdir -p tool/protect .cursor/rules .cursor/skills/protect-base .claude/rules .claude/skills
cp "$SRC/protect.py" tool/protect/protect.py
cp "$SRC/protected-base.mdc.template" .cursor/rules/protected-base.mdc
cp "$SRC/skill/SKILL.md.template" .cursor/skills/protect-base/SKILL.md
if [ ! -e .claude/skills/protect-base ]; then
  ln -s ../../.cursor/skills/protect-base .claude/skills/protect-base
fi
# Claude copy: same body, no Cursor frontmatter, so it always loads.
{
  echo "<!-- Claude copy of .cursor/rules/protected-base.mdc. Change both together. -->"
  awk 'n >= 2 { print } /^---$/ { n++ }' .cursor/rules/protected-base.mdc
} > .claude/rules/protected-base.md
echo "✅ Script, rule and /protect-base command"

if [ -f AGENTS.md ] && ! grep -q "protected-paths.txt" AGENTS.md; then
  printf '\n**Locked base code:** before editing a path listed in `ai_docs/protected-paths.txt`, follow `.cursor/rules/protected-base.mdc`.\n' >> AGENTS.md
  echo "✅ AGENTS.md line"
fi

python3 - <<'PY'
import json
import sys
from pathlib import Path

path = Path(".claude/settings.json")
run = 'f="$CLAUDE_PROJECT_DIR/tool/protect/protect.py"; [ ! -f "$f" ] || python3 "$CLAUDE_PROJECT_DIR/tool/protect/protect.py" '
wanted = {
    "PreToolUse": {"matcher": "Edit|Write|MultiEdit|NotebookEdit|Bash",
                   "hooks": [{"type": "command", "command": run + "hook"}]},
    "UserPromptSubmit": {"hooks": [{"type": "command", "command": run + "prompt"}]},
}
try:
    data = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
    hooks = data.setdefault("hooks", {})
    changed = False
    for event, entry in wanted.items():
        groups = hooks.setdefault(event, [])
        if entry not in groups:
            groups[:] = [g for g in groups if "tool/protect/protect.py" not in json.dumps(g)] + [entry]
            changed = True
except (ValueError, AttributeError, TypeError) as e:
    print(f"⚠️  {path} could not be read ({e}); it was not changed. Add these hooks by hand:")
    print(json.dumps({"hooks": {k: [v] for k, v in wanted.items()}}, indent=2))
    sys.exit(0)
if changed:
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
print("✅ Claude approval prompt (.claude/settings.json)")
PY

if [ "$GIT_CHECK" -eq 1 ]; then
  current="$(git config core.hooksPath || true)"
  existing="$(find "$(git rev-parse --git-common-dir)/hooks" -type f ! -name '*.sample' 2>/dev/null || true)"
  if [ -n "$current" ] && [ "$current" != ".githooks" ]; then
    echo "⚠️  Git already uses hooks from $current. Commit check not installed; call this from its pre-commit:"
    echo "    python3 tool/protect/protect.py pre-commit"
  elif [ -z "$current" ] && [ -n "$existing" ]; then
    echo "⚠️  This clone has its own git hooks, which .githooks would switch off:"
    echo "$existing" | sed 's/^/    /'
    echo "    Commit check not installed. Move them to .githooks/ and rerun."
  elif [ -f .githooks/pre-commit ] && ! grep -q "protect.py" .githooks/pre-commit; then
    echo "⚠️  .githooks/pre-commit exists. Commit check not installed; add this to it:"
    echo "    python3 tool/protect/protect.py pre-commit || exit 1"
  else
    mkdir -p .githooks
    [ -f .githooks/pre-commit ] || cp "$SRC/pre-commit" .githooks/pre-commit
    chmod +x .githooks/pre-commit
    git config core.hooksPath .githooks
    echo "✅ Commit check (this clone only)"
  fi
fi

echo ""
if [ -f ai_docs/protected-paths.txt ]; then
  echo "🔒 Kept your list: ai_docs/protected-paths.txt"
else
  echo "Nothing in the app is locked yet. Next: start a new Claude session and run /protect-base"
fi
