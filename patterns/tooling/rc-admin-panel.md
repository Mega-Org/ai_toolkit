# RC admin panel (local tooling)

## Purpose

Pattern for `tool/firebase/rc-admin/`: a **local-only** Node/Express admin UI that loads and publishes Firebase Remote Config JSON for **content policy** and **store updater** parameters. Binds to **127.0.0.1**; not for production hosting.

Names (feature ids, groups, payload fields) follow the [glossary](../../README.md#glossary-content-policy-and-store-updater).

## Fill when

- Scaffolding rc-admin in a new app, changing flavor matrix, or syncing template drift.
- Renaming RC keys on a live app (dual-write + purge — see [Legacy keys](#legacy-keys-dual-write-and-purge)).

## References

- Integration workflow: [`../../workflows/integration/remote-config-store-ops.md`](../../workflows/integration/remote-config-store-ops.md)
- Dart modules: [`../modules/content-policy.md`](../modules/content-policy.md), [`../modules/remote-config-store-updater.md`](../modules/remote-config-store-updater.md)
- Setup: [`../../setup/remote-config-store-ops.md`](../../setup/remote-config-store-ops.md)
- Template scaffold: [`../../templates/tooling/rc-admin/README.md`](../../templates/tooling/rc-admin/README.md)
- Rules: [`../../rules/firebase/remote-config-store-ops.md`](../../rules/firebase/remote-config-store-ops.md)

## Directory layout

```text
tool/firebase/rc-admin/
  package.json
  server.js              # Express + firebase-admin
  credentials.js         # service account or Firebase CLI login fallback
  rc-keys.js             # KEY_MAP, LEGACY_KEY_MAP, FLAVORS, resolveKeys()
  rc-groups.js           # Console parameter groups + legacy purge helpers
  payloads.js            # validate + preset builders + toLegacyPayload()
  pubspec-version.js     # reads app version from pubspec.yaml
  version-validate.js    # semver name rules (target_version)
  .env.example
  backups/               # gitignored — written before every purge
  public/
    index.html
    app.js
    shared.js            # preview KEY_MAP / LEGACY_KEY_MAP — keep in sync with rc-keys.js
    styles.css
    version-validate.js  # browser copy of the semver rules
    tabs/
      store-updater.js
      legacy-cleanup.js  # backup download + purge preview/confirm
```

Copy from [`../../templates/tooling/rc-admin/`](../../templates/tooling/rc-admin/) when missing.

## Configuration (`rc-keys.js`)

After Phase 0 analysis, set:

| Export | Meaning |
|--------|---------|
| `FEATURES` | `['contentPolicy', 'storeUpdater']` (fixed) |
| `FLAVORS` | `['app']` for `single_app`; flavor slugs for `multi_flavor` |
| `PLATFORMS` | `['android', 'ios', 'both']` |
| `KEY_MAP` | Nested `feature → flavor → platform → key string` |
| `LEGACY_KEY_MAP` | Same shape; pre-rename keys still read by shipped builds. Empty `{}` for a new app |
| `ALL_KEYS` / `LEGACY_KEYS` | Flat lists of every managed / legacy parameter |
| `resolveKeys(feature, flavor, platform)` | Returns key array (`both` → 2 keys) |
| `resolveLegacyKeys(feature, flavor, platform)` | Same for legacy keys; `[]` when none |

Add sync comments pointing to Dart `_Constants` in both modules.

**Single implicit flavor:** use `FLAVORS = ['app']` and map `KEY_MAP[feature].app.android` / `.ios`.

## Parameter groups (`rc-groups.js`)

Organize Console UI — **does not affect runtime key names**:

| Group | Keys |
|-------|------|
| **Content Policy** | All content policy RC keys (plus legacy keys until purged) |
| **Store Updater** | All store-updater RC keys |

`LEGACY_GROUP_NAMES` lists pre-rename group names (e.g. a former `Store Review` group). Keys found in a foreign or legacy group are **moved**, never deleted; legacy group shells are removed once empty.

Functions:

- `setGroupedParameter(template, key, definition)` — write JSON parameter inside its group (and remove stray copies elsewhere)
- `syncParameterGroups(template)` — relocate keys out of foreign groups, migrate stray top-level keys, drop empty legacy groups
- `findParameter(template, key)` — read from group or legacy top-level
- `listLegacyArtifacts(template)` / `purgeLegacyArtifacts(template)` — what a purge would remove / remove it

Every publish must set `valueType: 'JSON'`.

## Admin UI behavior

Two tabs: **Content Policy**, **Store Updater**.

Shared selectors:

- **Flavor** — hidden when `FLAVORS.length === 1` (single_app)
- **Platform** — android / ios / both

Actions per tab: Reload, Push custom, ON preset, OFF preset. Publish preview shows target keys + JSON payload.

Content Policy tab extras (only meaningful while `LEGACY_KEY_MAP` is non-empty):

- **Also write legacy keys** switch — sends `syncLegacy`; defaults on while any legacy key exists.
- **Legacy keys** card — read-only view of the legacy values.
- **Legacy cleanup** — Backup download, purge Preview → typed token → Delete.

Presets read pubspec version name via `pubspec-version.js` (path relative to tool dir, default `../../../pubspec.yaml`).

## Server API

| Method | Route | Body |
|--------|-------|------|
| GET | `/api/meta` | — |
| GET | `/api/config` | — (returns `config` and `legacyConfig`) |
| POST | `/api/sync-groups` | — |
| POST | `/api/push` | `{ feature, flavor, platform, payload, syncLegacy? }` |
| POST | `/api/presets/policy-on` | `{ flavor, platform, version?, syncLegacy? }` |
| POST | `/api/presets/policy-off` | `{ flavor, platform, syncLegacy? }` |
| POST | `/api/presets/update-on` | `{ flavor, platform, version?, forceUpdate? }` |
| POST | `/api/presets/update-off` | `{ flavor, platform }` |
| GET | `/api/backup` | — (full template JSON as a download) |
| POST | `/api/purge-legacy` | `{ dryRun?: true }` → plan + `confirmToken`; `{ dryRun: false, confirmToken }` → purge |

`syncLegacy` defaults to `true`. Optional `ADMIN_TOKEN` env → require `X-Admin-Token` header on `/api/*`.

## Legacy keys (dual-write and purge)

Used while renaming RC keys on a live app — full sequence in [`../modules/content-policy.md`](../modules/content-policy.md#migrating-rc-keys-on-a-live-app).

- **Dual-write.** A content policy publish writes the new payload to `KEY_MAP` keys and `toLegacyPayload(payload)` to `LEGACY_KEY_MAP` keys in **one** template version, so old and new builds never disagree.
- **Purge.** `POST /api/purge-legacy` defaults to a dry run that returns the keys, their current values, the legacy groups, and a `confirmToken` derived from the template `etag`. A real purge must echo that token; if the template changed since the preview the call returns `409`. The server also refuses while any primary key is unset, writes `backups/remote-config-<project>-<timestamp>.json`, then publishes.
- After the purge ships, empty `LEGACY_KEY_MAP` and `LEGACY_GROUP_NAMES`, and remove the Dart fallback.

## Environment

```env
FIREBASE_PROJECT_ID=
# Optional — when omitted, uses Firebase CLI login (~/.config/configstore/firebase-tools.json)
# GOOGLE_APPLICATION_CREDENTIALS=/absolute/path/to/service-account.json
PORT=3847
# ADMIN_TOKEN=optional
```

Service account needs **Firebase Remote Config Admin** (or Editor). Never commit `.env`, key JSON, or `backups/`.

**Local dev without a service account:** run `firebase login` once; `credentials.js` refreshes the CLI OAuth token using the public Firebase CLI client id (keep in sync with `firebase-tools` if Google rotates it).

## Makefile targets

```makefile
rc-admin-install:
	cd tool/firebase/rc-admin && npm install

rc-admin:
	cd tool/firebase/rc-admin && npm install && node server.js
```

Prefer Makefile targets over ad-hoc `flutter run`-style invocations in docs.

## Sync checklist

When changing keys:

1. `ai_docs/integrations/remote-config-store-ops.md` key table
2. `rc-keys.js` `KEY_MAP` (+ `LEGACY_KEY_MAP` when renaming)
3. `rc-groups.js` group key lists (+ `LEGACY_GROUP_NAMES` when renaming a group)
4. `public/shared.js` preview `KEY_MAP` / `LEGACY_KEY_MAP`
5. Dart `_Constants` in `_content_policy` and `_store_updater`

## Do not

- Bind the server to `0.0.0.0` in v1.
- Store toolkit project IDs or app package names — placeholders only in templates.
- Leave managed keys as loose top-level Console parameters after first publish.
- Delete legacy keys by hand in the Console while a shipped build still reads them — use the purge flow.
