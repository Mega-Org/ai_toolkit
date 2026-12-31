#!/bin/bash
# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 Magdy Ebrahim
# Usage: install-skills.sh            all skills
#        install-skills.sh <name> ..  only these, the others stay untouched
SKILLS_DIR=".cursor/skills"
TEMPLATES_DIR="ai_toolkit/templates/cursor-skills"

install_skill() {
    local skill=$1
    echo "  → $skill"
    cp -r "$TEMPLATES_DIR/$skill" "$SKILLS_DIR/"
    find "$SKILLS_DIR/$skill" -name "*.template" | while read f; do
        mv "$f" "${f%.template}"
    done
}

# Claude Code reads .claude/skills. Link there only when the app already uses that folder.
link_claude() {
    local skill=$1
    [ -d ".claude/skills" ] || return 0
    [ -e ".claude/skills/$skill" ] || [ -L ".claude/skills/$skill" ] && return 0
    ln -s "../../.cursor/skills/$skill" ".claude/skills/$skill"
    echo "    linked in .claude/skills"
}

if [ $# -gt 0 ]; then
    for skill in "$@"; do
        if [ ! -f "$TEMPLATES_DIR/$skill/SKILL.md.template" ]; then
            echo "❌ unknown skill: $skill. Available: $(ls "$TEMPLATES_DIR" | tr '\n' ' ')" >&2
            exit 1
        fi
    done
    mkdir -p "$SKILLS_DIR"
    for skill in "$@"; do
        install_skill "$skill"
        link_claude "$skill"
    done
    echo "✅ $# skill(s) installed"
    exit 0
fi

install_skill "feature-make-plan"
install_skill "feature-implement-phase"
install_skill "bugfix"
install_skill "autopilot-plan"
install_skill "backend-contract"
install_skill "feature-verify-pr"
install_skill "connect-api"

echo "✅ 7 skills installed"
