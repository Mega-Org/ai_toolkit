# RC admin template (`templates/tooling/rc-admin/`)

Portable scaffold for `tool/firebase/rc-admin/` in any Flutter app. Copy to the app repo and configure placeholders from Phase 0 analysis.

## Names

Use the canonical names from the [toolkit glossary](../../../README.md#glossary-content-policy-and-store-updater) — do not invent per-app variants.

| Layer | Content policy | Store updater |
|-------|----------------|---------------|
| Feature id (`FEATURES`, `/api/push`) | `contentPolicy` | `storeUpdater` |
| RC keys (`single_app`) | `content_policy_config_android` / `_ios` | `app_update_config_android` / `_ios` |
| JSON payload | `{ is_enabled, target_version }` | `{ is_enabled, min_version, force_update }` |
| Console group | `Content Policy` | `Store Updater` |
| Presets | `/api/presets/policy-on`, `/policy-off` | `/api/presets/update-on`, `/update-off` |
| Dart module | `lib/src/_content_policy/` | `lib/src/_store_updater/` |

## Placeholders (configure after copy)

| Placeholder | File | Description |
|-------------|------|-------------|
| `{{FIREBASE_PROJECT_ID}}` | `.env.example` → `.env` | Firebase project id |
| `{{GOOGLE_APPLICATION_CREDENTIALS}}` | `.env` | Absolute path to service account JSON (outside repo) |
| `{{PUBSPEC_REL_PATH}}` | `pubspec-version.js` | Default `../../../pubspec.yaml` from `tool/firebase/rc-admin/` |
| `{{DEPLOYMENT_MODE}}` | integration manifest | `single_app` \| `multi_flavor` |
| `{{FLAVORS}}` | `rc-keys.js` | e.g. `['app']` or `['user','security']` |
| `{{RC_KEY_MAP}}` | `rc-keys.js`, `rc-groups.js`, `public/shared.js` | Full key matrix from manifest |

## Default scaffold shape

The vendored template ships with **`single_app`** defaults:

- `FLAVORS = ['app']`
- Four RC keys (2 features × 2 platforms)
- Flavor selector hidden in UI when `FLAVORS.length === 1`
- `LEGACY_KEY_MAP = {}` and `LEGACY_GROUP_NAMES = []` — legacy switch, legacy card, and purge card are hidden

Replace key names and expand `KEY_MAP` for **`multi_flavor`** per [`../../../patterns/tooling/rc-admin-panel.md`](../../../patterns/tooling/rc-admin-panel.md).

## Renaming keys on a live app

Fill `LEGACY_KEY_MAP` (`rc-keys.js` and `public/shared.js`) with the old key names, add them to the group's `keys` list, and list any old Console group in `LEGACY_GROUP_NAMES`. Every content policy publish then dual-writes the old keys with `toLegacyPayload()`. Once no shipped build reads them: **Backup** → purge **Preview** → type the token → **Delete** (writes `backups/…json` first). Then empty the legacy maps again. Full sequence: [`../../../patterns/modules/content-policy.md`](../../../patterns/modules/content-policy.md#migrating-rc-keys-on-a-live-app).

## Copy into app

```bash
./ai_toolkit/setup/scripts/bootstrap-rc-admin.sh
# or --copy-template to refresh from this directory
```

Or manually:

```bash
rsync -a --exclude node_modules --exclude .env --exclude backups \
  ai_toolkit/templates/tooling/rc-admin/ tool/firebase/rc-admin/
```

Then:

1. Fill `ai_docs/integrations/remote-config-store-ops.md` from [`../docs/integration-manifest.md`](../../docs/integration-manifest.md)
2. Edit `rc-keys.js`, `rc-groups.js`, `public/shared.js` to match Dart `_Constants`
3. `cp .env.example .env` and set credentials
4. Add `tool/firebase/rc-admin/backups/` to `.gitignore`
5. `make rc-admin`

## Sync with live app tool

When the reference app's `tool/firebase/rc-admin/` gains UX or group fixes, re-vendor into this template (exclude `.env`, `node_modules/`, `backups/`). Keep toolkit files free of app-specific project ids, package names, and legacy key lists.

## References

- Workflow: [`../../../workflows/integration/remote-config-store-ops.md`](../../../workflows/integration/remote-config-store-ops.md)
- Setup: [`../../../setup/remote-config-store-ops.md`](../../../setup/remote-config-store-ops.md)
- Pattern: [`../../../patterns/tooling/rc-admin-panel.md`](../../../patterns/tooling/rc-admin-panel.md)
- Module: [`../../../patterns/modules/content-policy.md`](../../../patterns/modules/content-policy.md)
