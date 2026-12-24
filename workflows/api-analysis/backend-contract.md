# Backend contract

Checklist. Templates: [`../../templates/api/backend-request.md`](../../templates/api/backend-request.md), [`backend-reply.md`](../../templates/api/backend-reply.md), [`backend-gaps.md`](../../templates/api/backend-gaps.md), [`contracts-index.md`](../../templates/api/contracts-index.md). Register: `ai_specs/api/contracts/INDEX.md`.

**Commit:** false (default). `--commit` shows files + message, then waits. `--no-commits` = default. Never create a branch. Never push.

**Language:** generated documents (headings, labels, table headers, narrative) are in the project's base language: **English** unless the project sets another (`project.language` in `ai_specs/handoff/_source/shared.json`, or a line in `ai_docs/conventions.md`). Exact business wording, requirement quotes and UI copy may stay in their own language (for example Arabic), beside the base-language text.

**Budget:** `request.md` ≤ 25 KB. Check reads the request ID list + reply answer matrix only (~2 KB), not the full reply until `apply`.

## Args

```text
request <feature> [topic] [+figma] [--surface <s>] [--postman] [--commit]
request screen <slug> [--surface <s>] [--postman] [--commit]
request app [--surface <s>|all] [--postman] [--commit]
check <contract-folder> [--commit]
apply <contract-folder> [--commit]
intake <file> [--commit]
```

`<contract-folder>` = `YYYY-MM-DD-<feature>-<topic>` or a path under `ai_specs/api/contracts/`. `topic` defaults to the feature slug. `+figma` is **request** only, and only for screens the user names.

| Request scope | Output | Load |
|---------------|--------|------|
| `<feature>` (default) | contract folder + `request.md` | as under **request** below |
| `screen <slug>` | contract folder `YYYY-MM-DD-<feature>-<slug>` + `request.md`, IDs for that screen only | that screen's design file + its feature README sections |
| `app` | handoff pack ([**request app**](#request-app)) | every analysis source, phase by phase |

`--surface` limits the work to one app or audience (names come from the project: e.g. client, staff, admin). `--postman` adds a collection and environment. `screen` and `app` are reserved words: a feature with either name is requested as `request <name> <topic>`.

## Load (once; skip missing; no toolkit INDEX.md)

**All modes:** this file; `ai_specs/api/contracts/INDEX.md` (create from the register template if missing).

**request:** feature `README.md` sections `Feature Logic`, `Navigation flow`, `UI And UX`, plus — **design-only features** — `## Contract` → `### Proposed API (design-only)` and its fixtures section ([`../feature-delivery/design-only.md`](../feature-delivery/design-only.md)); `ai_specs/design/features/<feature>.md` + named `design/screens/*`; `ai_specs/api/features/<feature>/` headings if present. No new design analysis. Figma MCP only with `+figma` for named screens (read the screen file first).

**check:** request ID list (tables / headings `CH` `L` `D` `SM` `SV` `F` `SC` `N` `E` `Q`) + reply **Answer matrix** only. Do not load design or snapshot. Load the README only for a design-only feature, and then only `### Proposed API (design-only)` (to diff).

**apply:** agreed reply IDs you will write (not the whole reply unless a listed ID needs its JSON); feature `README.md` **Contract** section (incl. `### Proposed API (design-only)` when present); `plan.md` live phases; `ai_specs/api/features/<feature>/gaps.md`; feature `memory.md` **Agreed contract IDs** (read once).

**intake:** target file headings + endpoint paths only; `ai_specs/api/INDEX.md` **feature map** (headings and paths, not endpoint bodies).

**`request app` is the exception** to the request budget and the narrow load: it reads all analysis sources.

Read-once. Broad search → `explore` subagent. Do not invent fields.

## Stable IDs

`CH` `L` `D` `SM` `SV` `F` `SC` `N` `E` `Q` — every request ID must appear in the reply matrix.

## request

1. Ask only for **scope / out of scope** and **open questions** if they are missing. Wait.
2. Create `ai_specs/api/contracts/YYYY-MM-DD-<feature>-<topic>/` and `request.md` from the request template. Paste **How you must reply** verbatim. Fill **Backend summary** in the base language (a translated summary under it is optional: add it when the user or project asks). Fill L from existing logic; D as screen-by-state tables (name + Figma only when undescribed; add `Q` when nothing exists).
   **Design-only feature:** the `### Proposed API` JSON **is** the request body — one `SM`/`SV` row per proposed operation with its JSON as the expected shape (copy verbatim, do not extend), paths `TBD`; every `TBD(backend)` in the README becomes a `Q` row. Mark the request `design-derived`.
3. Add a register row, status `draft`. Create `INDEX.md` from the template if needed.
4. Handoff ≤10 lines: path, ID count, budget (`wc -c`), next: send to backend, then `/backend-contract check <folder>` after a reply.

### `--postman` (feature or screen)

Also write the same operations as pack sources in the contract folder (`_source/shared.json` + `_source/<surface>/<feature>.json`, format in [`system-pack.md`](../../templates/api/system-pack.md)) and run `python3 ai_toolkit/bin/contract-pack <folder>/_source <folder>/pack`. Send `request.md` with `pack/postman/`. Endpoint names match the `SV` rows.

## request app

For developers without repo access, across the whole system. Format: [`system-pack.md`](../../templates/api/system-pack.md). Output: `ai_specs/handoff/`.

1. Ask once: which surfaces, who builds what, base language (default English), what must stay private (commercial material, secrets, internal files), and whether screen images are needed.
2. Plan the phases in `ai_specs/handoff/PLAN.md` and wait for approval: coverage matrix (requirement → screen → endpoint) → shared rules and data model → one surface at a time → pack check → register update.
3. Write sources under `_source/`, generate with `bin/contract-pack`. Keep existing contract IDs (`SV`, `F`, `E`, `Q`) when a request already exists.
4. Never invent silently: unknowns and source conflicts become questions with an owner. Mark reliability per feature; `app-verified` only after the app's models read the JSON.
5. Pack check: collection parses, every `{{var}}` is in the environment, links resolve, no repo paths, tokens, other projects' data or private material, shapes agree across surfaces.
6. Point `ai_specs/api/INDEX.md` and the contracts register at the pack. Existing requests stay.

Replies still go through `check` / `apply` / `intake`, per feature.

## check

1. Collect request IDs. Read the reply answer matrix.
2. Flag missing IDs; `Different` without real JSON or with `…`.
   **Design-only feature:** also diff each reply JSON against `### Proposed API` — renamed, missing, extra, type or nullability changes — and list them in `gaps-N.md` under the same `SM`/`SV` ID (they drive model changes at `apply`).
3. Write `gaps-N.md` in the same folder (next N). Same ID format.
4. Set request + register to `answered` or `partially-answered`. Incomplete → wait; do not `apply`. Chat is not a reply.
5. Handoff: missing count, gaps path, next command (`apply` or wait).

## apply

Writes:

1. Feature `README.md` **Contract** (endpoints, fields, rules, TBDs, `Contracts:` register link) from agreed facts. **Design-only feature:** replace the `### Proposed API (design-only)` block (and its fixtures section) with the agreed Contract; keep a short *Proposed → agreed* field diff for the model update; point the plan's **Contract swap** phase `Inputs` at the reply IDs (that phase flips `_useFake` and updates models/fixtures).
2. Each phase `Inputs` in `plan.md` pointing at reply IDs (`contracts/<id>/reply.md#SV3`).
3. `ai_specs/api/features/<f>/gaps.md` — **append** `answered by contract <id> <reply ID>` on matching items. Never delete.
4. Request + register → `agreed`. `Need info` → `TBD(owner)` on Contract. Collection synced stays `no` until reanalyze.
5. Feature `memory.md`: replace the row for this contract folder (IDs just agreed, one-line note). Create the file from [`feature-memory.md`](../../templates/specs/feature-memory.md) if missing, and fill only that section. Do not append a second row for the same folder. Stay ≤ 3 KB. Do not fill the code map.

Do not rewrite handoff files.

Handoff: Contract updated, Inputs IDs, gaps appended, memory contract row, TBDs.

## intake

For any MD the backend sends:

1. Kind = `reply` if it is an answer matrix / request IDs; else `reference`. Features = endpoint paths matched to `api/INDEX.md` feature map (headings + paths only).
2. Add **one** header line only (do not rewrite the body):

```html
<!-- intake: kind=… | contract=… | features=… | received=YYYY-MM-DD | supersedes=… -->
```

3. Register row. Link the file from each related feature README (`Related Files` / Contract `Contracts:`).
4. If kind is `reply`, continue to **check** (same folder or the path you registered).

Do not rename, move, or rewrite existing backend files.

## Done when

The mode’s outputs exist; register row is current; no commit unless the user said yes after a file+message preview.
