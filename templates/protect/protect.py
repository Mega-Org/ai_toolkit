#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 Magdy Ebrahim
"""Base-code protection. The locked list is ai_docs/protected-paths.txt.

People:  status | suggest | check <path>... | approve | pause [30m|2h] | resume
Hooks:   hook (Claude PreToolUse) | prompt (Claude UserPromptSubmit) | pre-commit
"""
import fnmatch
import hashlib
import json
import os
import re
import shlex
import subprocess
import sys
import time
from pathlib import Path

LIST = "ai_docs/protected-paths.txt"
FLAG = "--unlock-base"
PAUSE, RESUME = "--pause-protect", "--resume-protect"
MAX_PAUSE = 24 * 3600
STATE = "base-protect"  # folder inside the git dir: unlocks, pauses and commit approvals

# Locked whatever the list says, and never opened by a flag or a pause.
GUARDS = (
    LIST,
    "tool/protect/",
    ".claude/settings.json",
    ".claude/settings.local.json",
    ".claude/rules/protected-base.md",
    ".cursor/rules/protected-base.mdc",
    ".cursor/skills/protect-base/",
    ".claude/skills/protect-base",
    ".githooks/pre-commit",
)
GENERATED = ("*.g.dart", "*.gen.dart", "*.freezed.dart", "*.config.dart", "*.mocks.dart")


# --- list and matching -------------------------------------------------------

def find_root(start):
    """Nearest folder above `start` that has a list (also right in a worktree)."""
    p = Path(start)
    for d in (p, *p.parents):
        if (d / LIST).is_file():
            return d
    return Path(os.environ.get("CLAUDE_PROJECT_DIR") or Path(__file__).resolve().parents[2])


def project():
    """Project root for commands a person runs, with or without a list yet."""
    cwd = Path(os.getcwd())
    for name in (LIST, "pubspec.yaml"):
        for d in (cwd, *cwd.parents):
            if (d / name).is_file():
                return d
    return find_root(cwd)


def read_list(root):
    try:
        text = (root / LIST).read_text(encoding="utf-8")
    except FileNotFoundError:
        return []
    lines = (re.sub(r"(^|\s)#.*", "", line).strip() for line in text.splitlines())
    return [line for line in lines if line]


def matches(pattern, rel):
    # Case-insensitive: macOS opens Lib/Core and lib/core as the same folder.
    pattern, rel = pattern.casefold().strip("/"), rel.casefold().strip("/")
    if "*" in pattern:
        target = rel if "/" in pattern else rel.rsplit("/", 1)[-1]
        return fnmatch.fnmatchcase(target, pattern)
    return rel == pattern or rel.startswith(pattern + "/")


def is_guard(rel):
    return any(matches(g, rel) for g in GUARDS)


def is_locked(rel, patterns):
    if is_guard(rel):
        return True
    locked = False
    for p in patterns:  # last match wins, like .gitignore
        if matches(p.lstrip("!"), rel):
            locked = not p.startswith("!")
    return locked


def relative(path, base):
    """(root, path relative to root), or (root, None) when outside the project."""
    full = Path(os.path.realpath(os.path.join(str(base), os.path.expanduser(str(path)))))
    root = find_root(full.parent)
    try:
        return root, full.relative_to(os.path.realpath(root)).as_posix()
    except ValueError:
        return root, None


def git(root, *args, check=False):
    out = subprocess.run(["git", "-C", str(root), *args], capture_output=True, text=True)
    if check and out.returncode:
        raise RuntimeError(out.stderr.strip() or "git failed")
    return out.stdout


def state_dir(root):
    d = git(root, "rev-parse", "--absolute-git-dir").strip()
    return Path(d) / STATE if d else None


# --- unlock flag -------------------------------------------------------------

def session_file(root, kind, session):
    d = state_dir(root)
    return d / (f"{kind}-" + re.sub(r"\W", "_", session or "none") + ".json") if d else None


def unlocked(root, session):
    f = session_file(root, "unlock", session)
    try:
        return json.loads(f.read_text()) if f else []
    except (OSError, ValueError):
        return []


def app_pause_file(root):
    d = git(root, "rev-parse", "--git-common-dir").strip()  # shared by all worktrees
    return root / d / STATE / "paused-until" if d else None


def app_paused_until(root):
    """End time of a whole-app pause, or None."""
    try:
        end = float(app_pause_file(root).read_text())
    except (AttributeError, OSError, ValueError):
        return None
    return end if 0 < end - time.time() <= MAX_PAUSE else None


def clock(end):
    return time.strftime("%a %H:%M", time.localtime(end))


def paused(root, session):
    """Why protection is paused, or None."""
    f = session_file(root, "pause", session)
    if f and f.exists():
        return "for this session"
    end = app_paused_until(root)
    return f"for the whole app until {clock(end)}" if end else None


# Text the user did not type. Tags are matched to the end when left unclosed.
NOT_TYPED = re.compile(
    r"<(pasted_content|system-reminder|agent-message|task-notification|teammate-message|"
    r"side-sessions-event|ci-monitor-event|untrusted[\w-]*)\b.*?(</\1[^>]*>|\Z)|```.*?(```|\Z)",
    re.S,
)


def parse_flag(prompt):
    """None without the flag, else the paths named right after it."""
    typed = NOT_TYPED.sub(" ", prompt)
    m = re.search(r"(?:^|\s)" + FLAG + r"(?=\s|$)(.*)", typed)
    if not m:
        return None
    paths = []
    for token in m.group(1).split():
        token = token.strip("`'\",;").lstrip("@").rstrip(".,")
        if token.startswith("--") or not re.search(r"[/.]", token):
            break
        paths.append(token)
    return paths


def has_flag(prompt, flag):
    """Only at the start or end, so a message that talks about a flag does not use it."""
    words = NOT_TYPED.sub(" ", prompt).split()
    return bool(words) and flag in (words[0], words[-1])


def cmd_prompt():
    data = json.load(sys.stdin)
    prompt = data.get("prompt") or ""
    if not NOT_TYPED.sub("", prompt).strip():
        return  # an automated message: neither unlocks nor locks again
    root = find_root(os.environ.get("CLAUDE_PROJECT_DIR") or data.get("cwd") or ".")
    session = data.get("session_id")
    f = session_file(root, "unlock", session)
    if f and f.exists():
        f.unlink()
    notes = pause_notes(root, session, prompt)
    asked = parse_flag(prompt)
    if asked is None and not notes:
        return
    patterns, opened = read_list(root), []
    for path in asked or []:
        _, rel = relative(path, root)
        if rel in (None, ".") or not (root / rel).exists():
            notes.append(f"{path}: not a path in this project, so nothing was unlocked for it.")
        elif is_guard(rel):
            notes.append(f"{path}: protection files are never unlocked by the flag.")
        else:
            opened.append(rel)
            if not is_locked(rel, patterns) and not covers_locked(rel, patterns):
                notes.append(f"{path}: was not locked.")
    if opened and f:
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_text(json.dumps(opened))
        notes.insert(0, "The user unlocked these for this request only: " + ", ".join(opened)
                     + ". Edit them without the proposal step, stay inside them, and show the"
                       " full diff of locked files at the end.")
    elif opened:
        notes.insert(0, "No git repository, so the unlock could not be recorded.")
    if asked == []:
        notes.append(f"{FLAG} was used without a folder. Nothing is unlocked. Ask which folder.")
    print(json.dumps({"hookSpecificOutput": {
        "hookEventName": "UserPromptSubmit",
        "additionalContext": "[base protection] " + " ".join(notes)}}))


def pause_notes(root, session, prompt):
    f, notes = session_file(root, "pause", session), []
    if has_flag(prompt, RESUME):
        if f and f.exists():
            f.unlink()
        notes.append("The user resumed protection for this session. Tell them so in one line.")
    elif has_flag(prompt, PAUSE):
        if not f:
            return ["No git repository, so the pause could not be recorded. Protection is still on."]
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_text("{}")
        notes.append(f"The user paused protection for this session. Tell them so in one line, and that {RESUME} ends it.")
    why = paused(root, session)
    if why:
        notes.append(f"Protection is paused {why}. Skip the proposal step, change locked files only as far as the "
                     "task needs, and show their full diff at the end. The protection files stay locked.")
    return notes


# --- Claude PreToolUse -------------------------------------------------------

def covers_locked(rel, patterns):
    """True when a folder contains something locked (rm -rf lib)."""
    prefix = "" if rel == "." else rel.casefold().strip("/") + "/"
    return any(p.casefold().startswith(prefix) for p in (*patterns, *GUARDS) if p[0] != "!")


WRITERS = {"rm", "mv", "cp", "tee", "touch", "truncate", "ln", "rsync", "install", "patch", "unlink"}
GIT_WRITERS = {"checkout", "restore", "rm", "mv"}
SCRIPTS = re.compile(r"^(python[\d.]*|node|ruby|perl|dart|osascript|php)$")
WRITE_CODE = re.compile(r"write|open\(|replace|rename|remove|unlink|delete|copy|move|truncate", re.I)
SEPARATORS = {";", "&&", "||", "|", "&", "(", ")", "|&", ";;"}


def bash_targets(command, cwd):
    """Paths a shell command looks set to write. A best effort, not a sandbox."""
    lexer = shlex.shlex(command.replace("\\\n", " ").replace("\n", " ; "), posix=True, punctuation_chars=True)
    lexer.whitespace_split = True
    lexer.commenters = ""
    try:
        tokens = list(lexer)
    except ValueError:
        tokens = command.split()
    segments, seg = [], []
    for t in tokens:
        if t in SEPARATORS:
            segments.append(seg)
            seg = []
        else:
            seg.append(t)
    segments.append(seg)
    found = []
    for seg in segments:
        words, i = [], 0
        while i < len(seg):
            if set(seg[i]) <= set("<>&|") and seg[i]:
                if ">" in seg[i] and i + 1 < len(seg):
                    found.append((seg[i + 1], cwd))
                i += 2
                continue
            words.append(seg[i])
            i += 1
        while words and (re.match(r"^\w+=", words[0]) or words[0] in ("sudo", "command", "env", "xargs", "time", "do", "then")):
            words.pop(0)
        if not words:
            continue
        name, args = os.path.basename(words[0]), words[1:]
        plain = [a for a in args if not a.startswith("-")]
        if name == "cd" and plain:
            cwd = os.path.join(cwd, os.path.expanduser(plain[0]))
        elif name == "cp":
            found += [(a, cwd) for a in plain[-1:]]
        elif name in WRITERS:
            found += [(a, cwd) for a in plain]
        elif name in ("sed", "gsed", "perl") and any(re.match(r"^-[a-zA-Z]*i|^--in-place", a) for a in args):
            found += [(a, cwd) for a in plain]
        elif name == "find" and any(a in ("-delete", "-exec", "-execdir") for a in args):
            if "-delete" in args or any(os.path.basename(a) in WRITERS | {"sed", "perl"} for a in args):
                found += [(a, cwd) for a in plain[:1]]
        elif name == "git":
            here = cwd
            while args and args[0] in ("-C", "-c"):
                if args[0] == "-C" and len(args) > 1:
                    here = os.path.join(cwd, args[1])
                args = args[2:]
            if args and args[0] in GIT_WRITERS and not {"-b", "--staged"} & set(args):
                found += [(a, here) for a in args[1:] if not a.startswith("-")]
        elif name in ("dart", "flutter") and args[:1] in (["format"], ["fix"]):
            if args[0] == "format" and not any(a.startswith(("--output=none", "--set-exit")) for a in args):
                found += [(a, cwd) for a in plain[1:]]
            elif args[0] == "fix" and "--apply" in args:
                found += [(a, cwd) for a in plain[1:] or ["."]]
    return found


def bash_reason(command, cwd, session):
    if re.search(r"protect\.py[\"']?\s+(approve|prompt|pause)", command) or STATE in command:
        return "This command changes a base-protection approval. Only you should do that."
    if "core.hookspath" in command.lower() and not re.search(r"--get|--show|config\s+core\.hooksPath\s*($|[;&|])", command):
        return "This command changes the git hooks folder, which can switch the commit check off."
    if re.search(r"\bgit\b[^;&|\n]*\bcommit\b[^;&|\n]*\s(--no-verify|-[a-z]*n[a-z]*)(\s|$)", command):
        return "This commit skips the git check for locked files."
    hits = []
    for target, base in bash_targets(command, cwd):
        root, rel = relative(target, base)
        if rel is None:
            continue
        patterns = read_list(root)
        if needs_ask(root, rel, patterns, session, folder=True):
            hits.append(rel)
    # Inline scripts: the path is only text, so look for it next to write code.
    first_words = re.findall(r"(?:^|[;&|\n(]\s*)([\w./-]+)", command)
    if not hits and any(SCRIPTS.match(os.path.basename(w)) for w in first_words) and WRITE_CODE.search(command):
        root = find_root(cwd)
        patterns = read_list(root)
        for token in re.findall(r"[\w@.\-]+(?:/[\w@.\-]+)+", command):
            r, rel = relative(token, cwd)
            if rel and (r / rel).exists() and needs_ask(r, rel, patterns, session, folder=False):
                # Running a guarded script is not editing it.
                if not (is_guard(rel) and re.search(r"python[\d.]*\s+[\"']?\S*protect\.py", command)):
                    hits.append(rel)
    if hits:
        return "This command looks set to change locked base code: " + ", ".join(sorted(set(hits)))
    return None


def needs_ask(root, rel, patterns, session, folder):
    locked = is_locked(rel, patterns) or (folder and (root / rel).is_dir() and covers_locked(rel, patterns))
    if not locked:
        return False
    if is_guard(rel) or (folder and covers_locked(rel, [])):
        return True  # a protection file, or a folder that holds one
    if paused(root, session):
        return False
    return not any(matches(u, rel) for u in unlocked(root, session))


def ask(reason):
    print(json.dumps({"hookSpecificOutput": {
        "hookEventName": "PreToolUse",
        "permissionDecision": "ask",
        "permissionDecisionReason": "🔒 " + reason}}))


def cmd_hook():
    try:
        data = json.load(sys.stdin)
        tool, args = data.get("tool_name"), data.get("tool_input") or {}
        cwd, session = data.get("cwd") or os.getcwd(), data.get("session_id")
        if tool == "Bash":
            reason = bash_reason(args.get("command") or "", cwd, session)
            if reason:
                ask(reason)
            return
        path = args.get("file_path") or args.get("notebook_path")
        if not path:
            return
        if STATE in Path(path).parts:
            return ask("This changes a base-protection approval. Only you should do that.")
        # Check the path as written too: a symlink in a locked folder may point elsewhere.
        root, rel = relative(path, cwd)
        if rel and needs_ask(root, rel, read_list(root), session, folder=False):
            ask(f"{rel} is locked base code. Approve only if you have seen the full proposal. "
                f"To allow a folder for one request, type {FLAG} <folder> in your message.")
    except Exception as e:  # never fail open without telling the user
        ask(f"The base-protection check failed ({type(e).__name__}: {e}). Approve only if this edit is safe.")


# --- git commit check --------------------------------------------------------

def staged_locked(root):
    patterns = read_list(root)
    raw = git(root, "diff", "--cached", "--raw", "--no-renames", "--abbrev=64", "-z", check=True).split("\0")
    pairs = list(zip(raw[0::2], raw[1::2]))
    return [(meta, path) for meta, path in pairs if is_locked(path, patterns)]


def fingerprint(staged):
    return hashlib.sha256("\n".join(m + p for m, p in staged).encode()).hexdigest()


def here():
    top = git(os.getcwd(), "rev-parse", "--show-toplevel").strip()
    return Path(top) if top else find_root(os.getcwd())


def cmd_pre_commit():
    root = here()
    staged = staged_locked(root)
    approved = state_dir(root) / "approved"
    if not staged or (approved.is_file() and approved.read_text() == fingerprint(staged)):
        return 0
    print("🔒 Commit stopped: it changes locked base code.\n", file=sys.stderr)
    for _, path in staged:
        print("   " + path, file=sys.stderr)
    print("\nTo review and approve exactly these changes, run this yourself in a terminal:"
          "\n   python3 tool/protect/protect.py approve\nthen commit again.", file=sys.stderr)
    return 1


def cmd_approve():
    root = here()
    staged = staged_locked(root)
    if not staged:
        print("No locked files are staged. Stage your changes first (git add).")
        return 0
    if not (sys.stdin.isatty() and sys.stdout.isatty()):
        print("Approval needs a person at a terminal. An AI must not run this.", file=sys.stderr)
        return 1
    mark = fingerprint(staged)
    paths = [":(top,literal)" + p for _, p in staged]
    subprocess.run(["git", "-C", str(root), "diff", "--cached", "--stat", "-p", "--", *paths])
    if input(f"\nApprove these {len(staged)} locked file(s) for commit? Type yes: ").strip().lower() != "yes":
        print("Not approved.")
        return 1
    d = state_dir(root)
    d.mkdir(parents=True, exist_ok=True)
    (d / "approved").write_text(mark)
    print("Approved. Commit now. Any further change to these files needs a new approval.")
    return 0


# --- pause for the whole app ---------------------------------------------------

def cmd_pause(rest):
    m = re.fullmatch(r"(\d+)([mh])", rest[0] if rest else "2h")
    seconds = int(m.group(1)) * (60 if m.group(2) == "m" else 3600) if m else 0
    if not 0 < seconds <= MAX_PAUSE:
        print("Give a time up to 24h, such as 30m or 2h.", file=sys.stderr)
        return 1
    if not (sys.stdin.isatty() and sys.stdout.isatty()):
        print("Pausing needs a person at a terminal. An AI must not run this.", file=sys.stderr)
        return 1
    f = app_pause_file(project())
    if not f:
        print("No git repository, so the pause cannot be recorded.", file=sys.stderr)
        return 1
    end = time.time() + seconds
    f.parent.mkdir(parents=True, exist_ok=True)
    f.write_text(str(end))
    print(f"Protection is paused for the whole app until {clock(end)}, on this computer only."
          "\nThe protection files and the git commit check stay on. End it early with: resume")
    return 0


def cmd_resume():
    f = app_pause_file(project())
    if f and f.exists():
        f.unlink()
    print(f"The whole-app pause is off. A session paused with {PAUSE} ends with {RESUME} in that session.")


# --- status, check, suggest --------------------------------------------------

def changed_files(root):
    out = git(root, "status", "--porcelain", "-z", "-uall", "--no-renames").split("\0")
    return [e[3:] for e in out if e]


def cmd_status():
    root = project()
    patterns = read_list(root)
    print(f"List: {LIST}" + ("" if (root / LIST).is_file() else "  (missing: run /protect-base)"))
    for p in patterns:
        gone = "*" not in p and not (root / p.lstrip("!")).exists()
        print(("  open    " if p[0] == "!" else "  locked  ") + p.lstrip("!") + ("   ⚠️  path not found" if gone else ""))
    try:
        hooks = json.dumps(json.loads((root / ".claude/settings.json").read_text()).get("hooks", {}))
    except (OSError, ValueError):
        hooks = ""
    on = "protect.py\\\" hook" in hooks and "protect.py\\\" prompt" in hooks
    print("Claude approval prompt: " + ("on" if on else "OFF"))
    end, d = app_paused_until(root), state_dir(root)
    if end:
        print(f"⏸  Paused for the whole app until {clock(end)}")
    sessions = len(list(d.glob("pause-*.json"))) if d else 0
    if sessions:
        print(f"⏸  Sessions paused with {PAUSE}: {sessions}")
    path = git(root, "rev-parse", "--git-path", "hooks/pre-commit").strip()
    hook = root / path if path else None
    active = bool(hook and hook.is_file() and os.access(hook, os.X_OK) and "protect.py" in hook.read_text(errors="replace"))
    print("Git commit check: " + ("on" if active else "off (optional)"))
    dirty = [f for f in changed_files(root) if is_locked(f, patterns)]
    print(f"Uncommitted locked files: {len(dirty)}")
    for f in dirty:
        print("  " + f)


def cmd_check(paths):
    for path in paths:
        root, rel = relative(path, os.getcwd())
        locked = rel and is_locked(rel, read_list(root))
        print(f"{'locked' if locked else 'open  '}  {rel or path}")


def cmd_suggest():
    root = project()
    lib, patterns = root / "lib", read_list(root)
    skip = {"_dev", "dev", "example", "generated", "gen"}
    found = []
    if lib.is_dir():
        found += [d for d in sorted(lib.iterdir()) if d.is_dir() and d.name not in {"src", "features", "feature", "modules", "pages", "screens", "l10n"} | skip]
        found += [f for f in sorted(lib.glob("*.dart"))]
        for parent in (lib / "src", lib / "features", lib / "src/features"):
            if parent.is_dir():
                found += [d for d in sorted(parent.iterdir()) if d.is_dir() and d.name not in skip
                          and (d.name[0] == "_" or d.name in {"core", "common", "shared", "widgets", "base"})]
    names = [f.relative_to(root).as_posix() + ("/" if f.is_dir() else "") for f in found]
    names += [p + "/" for p in re.findall(r"^\s*path\s*=\s*(\S+)", (root / ".gitmodules").read_text(), re.M)] if (root / ".gitmodules").is_file() else []

    dirty = changed_files(root)
    recent = git(root, "log", "--since=30 days ago", "--name-only", "--format=%x00").split("\0")
    sources = {f.relative_to(root).as_posix(): f.read_text(encoding="utf-8", errors="ignore") for f in lib.rglob("*.dart")} if lib.is_dir() else {}
    package = re.search(r"^name:\s*(\S+)", (root / "pubspec.yaml").read_text(), re.M) if (root / "pubspec.yaml").is_file() else None
    prefix = f"package:{package.group(1)}/" if package else None

    used = {}
    for src, text in sources.items():
        for uri in re.findall(r"^\s*(?:import|export)\s+['\"]([^'\"]+)", text, re.M):
            if prefix and uri.startswith(prefix):
                used.setdefault("lib/" + uri[len(prefix):], set()).add(src)
            elif ":" not in uri:
                used.setdefault(os.path.normpath(os.path.join(os.path.dirname(src), uri)), set()).add(src)
    print(f"{'path':<34}{'files':>6}{'used by':>9}{'dirty':>7}{'commits/30d':>13}  state")
    for n in names:
        users = {s for target, ss in used.items() if matches(n, target) for s in ss if not matches(n, s)}
        files = sum(matches(n, s) for s in sources)
        d = sum(matches(n, f) for f in dirty)
        c = sum(any(matches(n, f) for f in commit.split("\n") if f) for commit in recent)
        state = "already locked" if is_locked(n, patterns) else ("changing now" if d > 5 else "quiet")
        print(f"{n:<34}{files:>6}{len(users):>9}{d:>7}{c:>13}  {state}")

    print("\nLeave open (generated files and translations):")
    inside = [s for s in sources if any(matches(n, s) for n in names)]
    for g in GENERATED:
        if any(matches(g, s) for s in inside):
            print("  !" + g)
    for folder in sorted({f.parent.relative_to(root).as_posix() for f in lib.rglob("*.arb")} if lib.is_dir() else []):
        print(f"  !{folder}/")


def main(argv):
    cmd, rest = (argv[0] if argv else ""), argv[1:]
    table = {"hook": cmd_hook, "prompt": cmd_prompt, "pre-commit": cmd_pre_commit, "approve": cmd_approve,
             "status": cmd_status, "suggest": cmd_suggest, "resume": cmd_resume,
             "pause": lambda: cmd_pause(rest), "check": lambda: cmd_check(rest)}
    if cmd not in table:
        print(__doc__)
        return 1
    return table[cmd]() or 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
