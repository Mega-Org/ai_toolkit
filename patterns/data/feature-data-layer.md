## Agent card

**LOADMAP tags:** `data`
**Read rest of this file:** no, unless adding local persistence (split `datasources/remote` vs `local`) or renaming injectable bindings.

### Must
- Feature `data/`: `api/` (URL builders only), `datasources/`, `models/` (DTOs), `repository/` (`*RepositoryImpl`).
- While remote-only, keep datasources **flat** under `datasources/`. Split remote/local folders when local IO appears.
- Same file: `abstract class XxxDataSource` + `XxxDataSourceImpl` with `@Injectable(as: TheAbstract)`.
- Datasource methods take use-case `*Params` (or no args for `NoParams`); call `params.toMap` inside the datasource.
- Inline `DioHelper` + JSON unwrap in each **public** method (see remote-data-sources card).
- `final` on formal parameters that are not reassigned. Regenerate DI after `@injectable` moves/renames.

### Must not
- Put observer hubs in `data/` or `domain/`.
- Duplicate HTTP paths in cubits/pages; one `api/` surface per feature.
- Let the repository own raw path strings.
- Extract single-use `_unwrap*` / `_paginatedPayload` helpers.
- Branch on fake in repository, use case or cubit (fake lives only in the remote `*Impl`).

### When to load the rest
- Local datasource split or the observer/DI reminder bullets.
- Feature has no contract yet (design-only) → read **Design-only fake** below.

### Related (cards first)
- `rules/flutter/remote-data-sources.md`, `rules/core/network.md`; `+observer` if fan-out after success.

### Card protocol
- Default: this card is enough. Use `limit: 60` so you do not ingest the full leaf.
- Read the rest of **this** file only when **Read rest** is yes, or **When to load the rest** matches.
- Do not open `INDEX.md`, `rules/_index.md`, or `patterns/_index.md` to rediscover this leaf.
- Related files: open their **Agent cards** first; skip them if the other tag was not requested.
- No `tests` tag. Do not write or run tests. Do not commit unless the user asks.
- Edit in place; do not rewrite the whole leaf to “clean it up.”
- If the body is a stub (`Fill in later`), stop after this card; do not invent policy.
- Indexes, templates, and untagged leaves are not part of this tag.
- Spec templates, skills, and backend-contract work belong to later plan todos — not this card.

# Feature data layer layout

## Purpose

Keep **feature** `data/` folders aligned with clean architecture: API paths, remote/local IO, DTOs, and repository implementations stay discoverable and consistent across phases (`implement-phase`, `make-plan`).

## Standard folders

Under `lib/src/<feature>/data/`:

| Folder | Role |
|--------|------|
| **`api/`** | Relative URL builders / path constants only (e.g. `auth_api_paths.dart`). **Remote datasources** import this; presentation does not. |
| **`datasources/`** | Remote and/or local data access. **While the feature has only remote calls**, place implementations **directly** under `datasources/` (flat). When **local** persistence is added for this feature, introduce **`datasources/remote/`** and **`datasources/local/`** and move implementations accordingly. |
| **`models/`** | Feature DTOs, JSON models, mappers — not domain entities. |
| **`repository/`** | `*RepositoryImpl` implementing the feature domain repository. |

### Abstract datasource + implementation (same file)

For each datasource module, prefer:

1. An **`abstract class`** naming the capability (e.g. `ClientAuthenticationRemoteDataSource`) with **only** method signatures and doc comments.
2. A concrete **`…Impl`** class in the **same file**, implementing that abstract class.
3. **`@Injectable(as: TheAbstractClass)`** on the implementation so repositories and tests depend on the abstract type.

This matches core patterns (e.g. `SecureStorageDataSource` / `SecureStorageDataSourceImpl`) and keeps swap-friendly stubs or real HTTP implementations next to the contract. Regenerate DI after adding or renaming `@injectable` bindings.

**Exception — fake vs real remotes (env option):** When a feature needs a debug fake until a contract exists and the app already wires injectable environments, keep abstract + HTTP `*Impl` in the usual file with `env: [ApiSource.realValue]`, add a sibling `*_fake_remote_data_source.dart` with `env: [ApiSource.fakeValue]` and `FakeApi.run`, and leave the repository `@Injectable(as: Repo)` with **no env** and **no fake branches**. If there is no fake yet, omit `env` on the real impl so it registers in both. See `lib/core/network/fake_api.dart`.

**Design-only fake (private flag option):** For features planned with `make-plan --design-only` (no contract, no injectable env). Pick **one** option per app and record it in `ai_docs/conventions.md`.

- Same file, same `*Impl`: `static const bool _useFake = true; // flip when this feature's contract is live`.
- Each public method starts with an **inline** branch, then the usual inline `DioHelper` call:

```dart
@override
Future<HomeHubEntity> getHomeHub() async {
  if (_useFake && kDebugMode) {
    return FakeApi.run(() => ApiHomeHubModel.fromJson(_homeHubFixture));
  }
  final response = await DioHelper.get(HomeApiPaths.hub);
  return ApiHomeHubModel.fromJson(response.data['data']);
}
```

- Fixtures are private `const Map<String, dynamic>` at the bottom of the file (or `<feature>_fixtures.dart` next to it when large), copied from the README *Proposed API* JSON. Writes: `FakeApi.run(() {})` then success/echo.
- No `_getFake()` / `_getHttp()` split: that would be a single-use helper (see remote-data-sources rule).
- `lib/core/network/fake_api.dart` holds the delay helper only (`FakeApi.run`). No global flag, no env.
- `&& kDebugMode` keeps release builds on HTTP; drop it per app only if QA builds must show fakes.
- Exit: set `_useFake = false`, verify HTTP, delete the fixture.

### Formal parameters: `final` where applicable

In datasource (and similar IO) method signatures, prefer **`final`** on formal parameters when the binding is not reassigned in the body. Apply the same in private helpers (`_stub`, `_fetch`, …).

### Use-case params at the datasource boundary (not raw maps)

When the corresponding use case takes a **`NoParams` subclass** (feature params with a `toMap`), remote datasource methods should accept **that param type** — e.g. `Future<void> login(final LoginParams params)` — and call **`params.toMap`** only inside the datasource (or pass fields into Dio). Use cases whose repository API is **`NoParams`** literally (`logout`, `getProfile`, …) stay **parameterless** on the datasource. The repository then forwards **`params` objects** without building maps for HTTP.

### Inline HTTP and response parsing (no single-use private helpers)

Each public datasource method should contain the **`DioHelper` call and all JSON shaping for that endpoint** in one place. Do not extract `_paginatedPayload`, `_unwrap*`, or similar private methods used by only one public method. See [`../../rules/flutter/remote-data-sources.md`](../../rules/flutter/remote-data-sources.md) and [`remote-data-source-inline.md`](remote-data-source-inline.md).

## Rules of thumb

- **No observer hubs** in `data/` or `domain/` — broadcast observers and `*ObserverUpdater.notify…` belong in presentation only ([`../../rules/architecture/observer-presentation-only.md`](../../rules/architecture/observer-presentation-only.md)).
- **One import surface for HTTP paths** per feature: `api/` (or a single module there), not duplicated in cubits or pages.
- **Repository** orchestrates datasources and maps to domain entities; it does not own raw path strings.
- Regenerate DI (`build_runner`) after renaming or moving `@injectable` datasources or repository impls.

## References

- Network: [`../../rules/core/network.md`](../../rules/core/network.md)
- Phase workflow: [`../../workflows/feature-delivery/implement-phase.md`](../../workflows/feature-delivery/implement-phase.md)
