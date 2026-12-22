# Content policy module

> Formerly documented as "Remote Config store review" (`lib/src/_store_review/`, `StoreReview*`). See [Migrating RC keys on a live app](#migrating-rc-keys-on-a-live-app) for renaming an existing integration.

## Purpose

Pattern for `lib/src/_content_policy/`: a Firebase Remote Config–driven gate that **restricts sensitive UI** (hides or replaces it) for one specific app **version name**. Typical use: keep prices or checkout surfaces off screen for a build that must not show them yet; the same mechanism fits staged rollouts or maintenance-style restrictions.

The name describes **what is restricted**, not why or how it is configured. Canonical names for every layer are in the [glossary](../../README.md#glossary-content-policy-and-store-updater).

## Fill when

- Adding content policy to a new app, changing RC keys, or branching between `single_app` and `multi_flavor`.
- Renaming RC keys or payload fields on an app that is already live.

## References

- Integration workflow: [`../../workflows/integration/remote-config-store-ops.md`](../../workflows/integration/remote-config-store-ops.md)
- Updater sibling: [`remote-config-store-updater.md`](remote-config-store-updater.md)
- RC admin: [`../tooling/rc-admin-panel.md`](../tooling/rc-admin-panel.md)
- App manifest: `ai_docs/integrations/remote-config-store-ops.md`

## Canonical names

| Layer | Value |
|-------|-------|
| Folder | `lib/src/_content_policy/` |
| Library file | `content_policy.dart` |
| State holder | `ContentPolicyManager` (`Cubit<Async<bool>>`) |
| Widget wrapper | `ContentPolicyGate` |
| Route guard | `ContentPolicyRouteGuard` |
| Entity | `ContentPolicyEntity` |
| JSON contract | `{ "is_enabled": bool, "target_version": "x.y.z" }` |
| RC keys | `content_policy_config_android` / `content_policy_config_ios` (`single_app`) |
| Console group | `Content Policy` |
| rc-admin feature id | `contentPolicy` |

Use these exact names in every app so the pattern is recognizable across projects. Only `multi_flavor` key names add a flavor segment (see [RC keys](#rc-keys-_constants)).

## File layout

Use a **library root** + `part` files under a single `src/` tree (no duplicate `models/` at library root).

```text
lib/src/_content_policy/
  content_policy.dart                # library; all package: imports
  src/
    content_policy_manager.dart      # part — Cubit
    content_policy_gate.dart         # part — conditional widget + imperative checks
    content_policy_route_guard.dart  # part — pops restricted routes
    constants/constants.dart         # part — RC key names
    models/
      config_model.dart              # part — sealed _PlatformConfig
      content_policy_entity.dart     # part — JSON entity
```

```dart
// content_policy.dart (library)
import 'package:firebase_remote_config/firebase_remote_config.dart';
import 'package:package_info_plus/package_info_plus.dart';
import 'package:pub_semver/pub_semver.dart';
// … host app imports (core, equatable, flutter_bloc, etc.)

part 'src/constants/constants.dart';
part 'src/models/config_model.dart';
part 'src/models/content_policy_entity.dart';
part 'src/content_policy_gate.dart';
part 'src/content_policy_manager.dart';
part 'src/content_policy_route_guard.dart';
```

Part files use `part of '../content_policy.dart';` or `part of '../../content_policy.dart';` (relative — never `package:` in `part of`).

## RC payload (`ContentPolicyEntity`)

Firebase parameter value is **JSON**:

```json
{ "is_enabled": true, "target_version": "1.0.0" }
```

| Field | Type | Meaning |
|-------|------|---------|
| `is_enabled` | `bool` | Master switch |
| `target_version` | `string` | Semver **name only** (`major.minor.patch`) — compared to `PackageInfo.version` |

**Restricted** when `is_enabled == true` **and** `target_version == PackageInfo.version` (parsed with `pub_semver`). Any other build is unrestricted.

**OFF preset:** `{ "is_enabled": false, "target_version": "0.0.0" }`

```dart
factory ContentPolicyEntity.fromJson(Map<String, dynamic> json) {
  return ContentPolicyEntity(
    isEnabled: json['is_enabled'] ?? false,
    targetVersion: json['target_version'] ?? '0.0.0',
  );
}
```

During a field rename, read the old field as a fallback (`json['target_version'] ?? json['review_version'] ?? '0.0.0'`) — see the migration section.

## RC keys (`_Constants`)

Define key name constants in `src/constants/constants.dart` with a sync comment:

```dart
// RC keys — keep in sync with tool/firebase/rc-admin/rc-keys.js (contentPolicy).
static const String remoteConfigKeyAndroid = 'content_policy_config_android';
static const String remoteConfigKeyIOS = 'content_policy_config_ios';
```

Key count follows `deployment_mode` in the integration manifest:

| Mode | Keys | Naming |
|------|------|--------|
| `single_app` | 2 (android, ios) | `content_policy_config_<platform>` |
| `multi_flavor` | 4 (2 flavors × 2 platforms) | `<flavor>_content_policy_config_<platform>` |

## `_PlatformConfig` — key resolution

Sealed hierarchy picks **one** RC key at runtime.

### `single_app`

Branch on `Platform` only:

```dart
sealed class _PlatformConfig extends Equatable {
  final String remoteConfigKey;

  const _PlatformConfig({required this.remoteConfigKey});

  factory _PlatformConfig.fromPlatform() {
    return Platform.isAndroid ? const _AndroidConfig() : const _IosConfig();
  }

  @override
  List<Object?> get props => [remoteConfigKey];
}

class _AndroidConfig extends _PlatformConfig {
  const _AndroidConfig()
    : super(remoteConfigKey: _Constants.remoteConfigKeyAndroid);
}

class _IosConfig extends _PlatformConfig {
  const _IosConfig() : super(remoteConfigKey: _Constants.remoteConfigKeyIOS);
}
```

### `multi_flavor`

Add the flavor dimension via the app's environment getter (e.g. `getAppEnvironment`):

```dart
factory _AndroidConfig.getEnv() {
  switch (getAppEnvironment) {
    case AppEnvironmentEnum.flavorA:
      return const _FlavorAAndroidConfig();
    case AppEnvironmentEnum.flavorB:
      return const _FlavorBAndroidConfig();
  }
}
```

Mirror for iOS. Each leaf config passes the correct `_Constants.remoteConfigKey*`.

## `ContentPolicyManager`

- Extends `Cubit<Async<bool>>` where `true` = **restricted**.
- Constructor calls `_init()`: `ensureInitialized`, `fetchAndActivate`, read RC JSON, emit result.
- Listens to `onConfigUpdated`; when the update touches this key, debounces (~1s), re-fetches, re-emits.
- **Fail closed:** any exception emits `Async.success(true)`; until the first success, readers treat the state as restricted (`state.data ?? true`).
- An **empty** parameter means "not configured" and resolves to **unrestricted** (`false`).

Register at app root:

```dart
BlocProvider(
  create: (_) => ContentPolicyManager(),
  lazy: false,
)
```

**`multi_flavor`:** one provider per `_<flavor>_app.dart` shell.

## `ContentPolicyGate`

Wraps widgets that must not show while restricted:

```dart
ContentPolicyGate(
  child: PriceCard(...),
  // optional: restrictedWidget (defaults to SizedBox.shrink())
)
```

Imperative checks:

- `ContentPolicyGate.isRestricted(context)` — when a `BuildContext` under the provider is available.
- `ContentPolicyGate.isRestrictedFromApp()` — context-less call sites (cubits, notification handlers); fails closed when the navigator is not mounted.

## `ContentPolicyRouteGuard`

Wrap whole pages (purchase, checkout, payment) so leftover navigation — notifications, deep links, saved routes — cannot land on them while restricted:

```dart
ContentPolicyRouteGuard(child: CheckoutPage(...))
```

It renders nothing while restricted and pops the route (via `AppRouter.pop`) after the first frame, and again if the policy flips to restricted while the page is open.

## Semver rules

- Compare **`PackageInfo.version`** (name) — not build number (`1.0.0+42` → use `1.0.0`).
- RC admin validates the same shape (see `version-validate.js` in the rc-admin template).

## Migrating RC keys on a live app

Use this when renaming keys or payload fields (for example from the former `store_review_config_*` / `review_version` names). A hard rename is unsafe: builds already in users' hands — or in store review — keep reading the **old** key; once it is gone they read an empty value, which resolves to **unrestricted**, and restricted UI reappears.

Three steps, each shipped separately:

1. **Dual-read in the app.** Read the new key first; if it is empty, fall back to the legacy key. Match either key in `onConfigUpdated`. Read the new JSON field with the old one as fallback.

   ```dart
   // Legacy (pre-<new version>) — remove after old builds are retired.
   static const String legacyRemoteConfigKeyAndroid = '<old_key_android>';
   static const String legacyRemoteConfigKeyIOS = '<old_key_ios>';
   ```

   ```dart
   var jsonString = _remoteConfig.getString(_config.remoteConfigKey);
   if (jsonString.isEmpty) {
     jsonString = _remoteConfig.getString(_config.legacyRemoteConfigKey);
   }
   if (jsonString.isEmpty) return false;
   ```

   `_PlatformConfig` gains `legacyRemoteConfigKey` next to `remoteConfigKey`.

2. **Dual-write in the tool.** rc-admin keeps a `LEGACY_KEY_MAP` and, on every publish, writes the new payload to the new keys **and** the old-shaped payload (`toLegacyPayload()`) to the legacy keys in the same template version. The panel shows legacy values read-only and lets you turn dual-write off per publish (`syncLegacy: false`).
3. **Purge once old builds are retired.** When no supported build reads the legacy keys, download a backup, run the purge preview (dry run), and confirm with the token. The tool refuses to purge while any new key is still unset. Then delete the legacy constants, the fallback read, and `LEGACY_KEY_MAP`.

Order matters: publish the new keys (step 2) **before** shipping a build that reads only the new keys, and purge (step 3) only after every build that depends on the legacy keys has left review and is below your supported minimum.

## Do not

- Hardcode app or flavor names in toolkit prose — use the integration manifest.
- Store RC keys in multiple Dart files without a single constants part.
- Use loose top-level Firebase parameters when the admin tool manages groups (see tooling pattern).
- Rename RC keys or payload fields on a live app without the dual-read → dual-write → purge sequence above.
- Invent per-app names (`ReviewGate`, `store_mode_config_*`, …) — use the canonical names.
