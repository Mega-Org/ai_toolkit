# Templates: API (`templates/api/`)

## Purpose

Reusable skeletons for app-specific API **collection** knowledge bases. Copy into the app repo's `ai_specs/api/` and fill with project facts.

## Contents

| File | Topic |
|------|--------|
| [`api-readme.md`](api-readme.md) | How to use / update / send collection handoff (app `README.md`) |
| [`contracts-index.md`](contracts-index.md) | Register: `ai_specs/api/contracts/INDEX.md` (contracts + intake docs) |
| [`backend-request.md`](backend-request.md) | Contract request (`request.md`) — locked section order, stable IDs, ≤ 25 KB |
| [`system-pack.md`](system-pack.md) | Handoff pack layout and JSON source format (`request app`, `--postman`); starters in `pack/`; built by `bin/contract-pack` |
| [`backend-reply.md`](backend-reply.md) | Contract reply (`reply.md`) — answer matrix first |
| [`backend-gaps.md`](backend-gaps.md) | Contract check output (`gaps-N.md`) |
| [`api-index.md`](api-index.md) | Master index, collection IDs, feature map |
| [`snapshot-meta.md`](snapshot-meta.md) | Snapshot source metadata + hash |
| [`inventory.md`](inventory.md) | Flat operation inventory |
| [`workflows.md`](workflows.md) | Multi-step **API journeys** → `analysis/workflows.md` (not agent playbooks) |
| [`gaps-index.md`](gaps-index.md) | Rollup of gaps by feature |
| [`feature-overview.md`](feature-overview.md) | Per-feature overview |
| [`feature-endpoints.md`](feature-endpoints.md) | Per-feature endpoint table |
| [`feature-gaps.md`](feature-gaps.md) | Per-feature gap list |
| [`edit-brief.md`](edit-brief.md) | Per-feature **collection** edits + questions (pack source) |
| [`collection-handoff.md`](collection-handoff.md) | Dated archive under `handoff/`; `COLLECTION_HANDOFF.md` is a pointer |
| [`reanalysis-delta.md`](reanalysis-delta.md) | History entry after reanalyze |
| [`response-capture-log.md`](response-capture-log.md) | Per-feature log of real captured responses (from test-and-capture) |
| [`app-map.md`](app-map.md) | `/connect-api`: server, dashboard, roles, allowed changes |
| [`status-map.md`](status-map.md) | `/connect-api`: server status, who changes it, what each role sees |
| [`bugs.md`](bugs.md) | `/connect-api`: bugs proven by a test, with their state |
| [`connect-plan.md`](connect-plan.md) | `/connect-api`: the plan approved before a run |
| [`feature-scenarios.md`](feature-scenarios.md) | Per-feature live test scenarios |
| [`feature-results.md`](feature-results.md) | Per-feature results and screenshots |
| [`api-test.config.json`](api-test.config.json) | Settings of `bin/api-test` → `tool/api/api-test.json` |
| [`screen-requirement.md`](screen-requirement.md) | Per-screen expected data + API needs (design → API bridge; planning-only) |

## References

- Workflows: [`../../workflows/api-analysis/_index.md`](../../workflows/api-analysis/_index.md)
- Backend contract: [`../../workflows/api-analysis/backend-contract.md`](../../workflows/api-analysis/backend-contract.md)
- Pack handoff: [`../../workflows/api-analysis/pack-collection-handoff.md`](../../workflows/api-analysis/pack-collection-handoff.md)
- Test & capture: [`../../workflows/api-analysis/test-and-capture.md`](../../workflows/api-analysis/test-and-capture.md)
- Screen data analysis (design → API): [`../../workflows/product-analysis/screen-data-analysis.md`](../../workflows/product-analysis/screen-data-analysis.md)
