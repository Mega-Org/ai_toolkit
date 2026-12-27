# Setup (`setup/`)

## Purpose

**One-time and recurring project bootstrapping**: creating Flutter apps, optional Melos monorepos, CI templates (GitHub / GitLab), and how `setup/` relates to `patterns/` and `workflows/`. Use this folder before writing large amounts of new code in a fresh repo or after cloning.

## Contents

| File | Topic |
|------|--------|
| [`README.md`](README.md) | What belongs in setup vs patterns vs workflows |
| [`new-flutter-app.md`](new-flutter-app.md) | Checklist for a new app: create project, lints, injectable, optional flavors |
| [`flavors.md`](flavors.md) | Tariq Alsamo client/provider flavors: matrix, native snippets, Makefile, verification |
| [`melos-monorepo.md`](melos-monorepo.md) | Optional Melos monorepo notes |
| [`ci-github-gitlab.md`](ci-github-gitlab.md) | Optional CI recipes for GitHub / GitLab |
| [`remote-config-store-ops.md`](remote-config-store-ops.md) | Content policy, force update, local RC admin panel |
| [`per-app-integration.md`](per-app-integration.md) | Add/sync/pull/push this toolkit as a git submodule (Mac + Windows) |
| [`scripts/bootstrap-rc-admin.sh`](scripts/bootstrap-rc-admin.sh) | Copy rc-admin template, npm install, print URL |
| [`install.sh`](install.sh) | Skills + rules + ignore files + license marker + verify |
| [`install-ignore.sh`](install-ignore.sh) | Merge `.cursorignore` / `.cursorindexingignore` into the app root |
| [`install-protect.sh`](install-protect.sh) | Opt-in base-code protection; not run by `install.sh` |

## License

This toolkit is Apache-2.0. `install.sh` copies [`LICENSE`](../LICENSE) and
[`NOTICE`](../NOTICE) into the project root and writes
`.cursor/.ai_toolkit_license`; `verify-setup.sh` checks all three. Rationale:
[`docs/licensing.md`](../docs/licensing.md).

## References

- After scaffolding, load enforceable rules: [`rules/_index.md`](../rules/_index.md)
- Feature work playbooks: [`workflows/README.md`](../workflows/README.md)
- Toolkit entrypoint: [`INDEX.md`](../INDEX.md)
