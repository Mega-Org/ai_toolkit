# Remote Config store-ops setup

## Purpose

Prerequisites and one-time bootstrap for **content policy**, **store updater**, and the local **RC admin panel** in a Flutter app using this toolkit.

## Fill when

- First-time integration, new developer machine, or CI docs for rc-admin.

## References

- Workflow: [`../workflows/integration/remote-config-store-ops.md`](../workflows/integration/remote-config-store-ops.md)
- Glossary (canonical names): [`../README.md#glossary-content-policy-and-store-updater`](../README.md#glossary-content-policy-and-store-updater)
- Patterns: [`../patterns/modules/_index.md`](../patterns/modules/_index.md), [`../patterns/tooling/rc-admin-panel.md`](../patterns/tooling/rc-admin-panel.md)
- Rules: [`../rules/firebase/remote-config-store-ops.md`](../rules/firebase/remote-config-store-ops.md)
- Bootstrap script: [`scripts/bootstrap-rc-admin.sh`](scripts/bootstrap-rc-admin.sh)
- Aliases: [`../alias/firebase.md`](../alias/firebase.md)

## Prerequisites checklist

| Requirement | Notes |
|-------------|--------|
| **Node.js 18+** | For `tool/firebase/rc-admin/` |
| **Firebase project** | Shared across app flavors unless documented otherwise |
| **Service account JSON** | Remote Config Admin role; store **outside** repo (optional if `firebase login` is active) |
| **`GOOGLE_APPLICATION_CREDENTIALS`** | Optional absolute path in `tool/firebase/rc-admin/.env`; when omitted, rc-admin uses Firebase CLI login |
| **Flutter deps** | Add if missing: `firebase_remote_config`, `package_info_plus`, `pub_semver`, `url_launcher` |
| **Integration manifest** | `ai_docs/integrations/remote-config-store-ops.md` after Phase 0 |

## Flutter dependencies

In host app `pubspec.yaml`:

```yaml
dependencies:
  firebase_remote_config: ^any  # match app's Firebase BOM
  package_info_plus: ^any
  pub_semver: ^any
  url_launcher: ^any
```

Firebase must already be initialized before RC modules fetch (typical: after `Firebase.initializeApp` in bootstrap).

## RC admin bootstrap

### 1. Copy scaffold (if missing)

Copy [`../templates/tooling/rc-admin/`](../templates/tooling/rc-admin/) → `tool/firebase/rc-admin/`.

### 2. Configure environment

```bash
cp tool/firebase/rc-admin/.env.example tool/firebase/rc-admin/.env
# Edit .env — set FIREBASE_PROJECT_ID (required)
# Optional: GOOGLE_APPLICATION_CREDENTIALS for a service account JSON outside the repo
# Otherwise ensure you ran: firebase login
```

### 3. Configure keys

From the integration manifest, edit:

- `rc-keys.js` — `FLAVORS`, `KEY_MAP` (leave `LEGACY_KEY_MAP` empty unless renaming keys on a live app)
- `rc-groups.js` — group key lists (`LEGACY_GROUP_NAMES` empty for a new app)
- `public/shared.js` — preview `KEY_MAP` / `LEGACY_KEY_MAP` (must match)

### 4. Install and run

**Makefile (preferred):**

```makefile
rc-admin-install:
	cd tool/firebase/rc-admin && npm install

rc-admin:
	cd tool/firebase/rc-admin && npm install && node server.js
```

**Or bootstrap script:**

```bash
./ai_toolkit/setup/scripts/bootstrap-rc-admin.sh
# optional: --copy-template to force copy from ai_toolkit template
```

Open `http://127.0.0.1:3847` (or `PORT` from `.env`).

## `.gitignore` entries

Ensure the app repo ignores:

```gitignore
tool/firebase/rc-admin/.env
tool/firebase/rc-admin/node_modules/
tool/firebase/rc-admin/backups/
**/secrets/*-rc-admin.json
```

## Firebase Console

Create two **parameter groups** (names fixed by rc-admin):

- **Content Policy**
- **Store Updater**

Initial publish can be done via rc-admin presets or manual Console entry. Use **JSON** value type for all managed keys.

## Verification

1. `make rc-admin` → panel loads project id and pubspec version
2. GET `/api/config` returns all keys from manifest
3. Push policy OFF → app no longer treats the build as restricted
4. `dart analyze` clean after Dart module wiring

See [`../reference/checklist-remote-config-store-ops.md`](../reference/checklist-remote-config-store-ops.md).

## Troubleshooting

| Symptom | Fix |
|---------|-----|
| `FIREBASE_PROJECT_ID is required` | Copy `.env.example` → `.env` and set project id |
| Service account file not found | Set `GOOGLE_APPLICATION_CREDENTIALS` to an absolute path, or run `firebase login` and omit it |
| `invalid_client` on Firebase CLI auth | Update `credentials.js` OAuth client ids from current `firebase-tools` (`lib/api.js`) |
| PERMISSION_DENIED on publish | Grant Remote Config Admin to service account |
| App ignores RC changes | Restart app; check correct flavor/platform key |
| Purge returns 409 | Template changed since the preview, or a new key is unset — publish the new keys, then preview again |
| Port in use | Change `PORT` in `.env` |
