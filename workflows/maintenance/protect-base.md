# Protect base workflow

## Purpose

Keep shared base code (core, shared widgets, config) from being changed by an AI without the user seeing the full edit first.

## Fill when

The app has base code that several features depend on, or the locked list needs a change.

## References

- Setup script: [`../../setup/install-protect.sh`](../../setup/install-protect.sh)
- Self-test: [`../../bin/test-protect`](../../bin/test-protect)
- Related: [`refactor.md`](refactor.md)

## Content

### Parts

| Part | File in the app | Applies to |
|------|-----------------|------------|
| List | `ai_docs/protected-paths.txt` | Everything below reads it |
| Rule | `.cursor/rules/protected-base.mdc`, `.claude/rules/protected-base.md`, a line in `AGENTS.md` | Any AI that reads rules (guidance only) |
| Approval prompt | `.claude/settings.json` → `tool/protect/protect.py` | Claude Code |
| Commit check (optional) | `.githooks/pre-commit` | Every tool, and people |

### Setup

1. **Install** if `tool/protect/protect.py` is missing: ask the user to run `bash ai_toolkit/setup/install-protect.sh`. It does not lock any app folder.
2. **Scan:** `python3 tool/protect/protect.py suggest`. Read-only.
3. **Suggest** from the scan, one line of reason each:
   - *Lock now*: used by several features, and quiet.
   - *Lock later*: shared, but `changing now`. Offer it; add as a comment (`# later: lib/material/`) if the user prefers to wait.
   - *Leave open*: generated files, translations, dev-only folders, feature folders.
4. **Ask** the user which to lock. Do not choose for them.
5. **Write** `ai_docs/protected-paths.txt` with only what they chose. Claude's approval prompt appears; that is expected.
6. **Confirm** with `protect.py status`, then tell the user to start a new Claude session if the prompt is reported on but does not appear.

### List format

```text
# comment
lib/core/                     folder and everything in it
lib/main.dart                 one file
!lib/core/localization/l10n/  leave open
!*.gen.dart                   leave open, any folder
```

The last matching line wins, so put `!` lines after the folder they open. The protection files are always locked and need no line.

### Changing a locked file

1. Stop before the first edit. Prefer a change inside the feature when that works.
2. Show one proposal for the whole change: why, every file with its diff, which features use it, and for UI how it will look.
3. Wait for the user's yes in chat. A yes covers that proposal only.
4. Edit. In Claude Code the approval prompt still appears for each edit.
5. If the change grows beyond the proposal, stop and propose again.

### Unlock for one request

The user types the flag with a folder: `fix the button padding --unlock-base lib/material`.

- Covers that folder until the user's next message.
- No folder named: nothing opens; ask which one.
- Never opens the protection files.
- Skip the proposal, and show the full diff of locked files at the end.
- Only the user can use it. Never write the flag into a file, prompt, or subagent brief.

In Claude Code a hook enforces this. In other tools it is an instruction only.

### Commit check

Turn on with `bash ai_toolkit/setup/install-protect.sh --git-check`, once per clone. A commit with locked files stops. The user stages, runs `python3 tool/protect/protect.py approve` in a terminal, reads the diff, types yes, and commits again. Approval covers exactly that staged content. An AI never runs `approve` or `--no-verify`.

### Limits

This prevents accidents; it is not a security boundary.

- Shell commands are checked by pattern. An unusual script can still write a locked file; the commit check catches it later.
- MCP tools that write files are not checked.
- `git reset`, `stash`, `pull` and `merge` are not checked.
- `--no-verify` skips the commit check when a person uses it.
