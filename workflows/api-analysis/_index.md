# Workflows: API analysis (`workflows/api-analysis/`)

## Purpose

**API collection analysis and handoff**: ingest Postman, Apidog, or local OpenAPI/collection snapshots; analyze gaps per feature; reanalyze when collections change; pack one **collection handoff** file (questions + **collection edits**); and, once endpoints are callable, **test and capture** real response examples back into the collection.

Reusable playbooks and templates stay in `ai_toolkit/`. Project facts live in each app's `ai_specs/api/`.

## How to use (team)

| Say to the AI / intent | Workflow |
|------------------------|----------|
| First-time or full API analysis | [`analyze-collection.md`](analyze-collection.md) |
| Collection changed / update analysis | [`reanalyze-collection.md`](reanalyze-collection.md) |
| One feature only | [`feature-api-report.md`](feature-api-report.md) |
| Ingest / refresh snapshot only | [`ingest-collection.md`](ingest-collection.md) |
| Build file to send to collection owners | [`pack-collection-handoff.md`](pack-collection-handoff.md) |
| Backend contract (`/backend-contract` request / check / apply / intake) | [`backend-contract.md`](backend-contract.md) — skill `/backend-contract`. Register: `ai_specs/api/contracts/INDEX.md`. |
| Run endpoints and save real examples | [`test-and-capture.md`](test-and-capture.md) |
| Connect features to the live API, tested (`/connect-api`, trial) | [`connect-feature-api.md`](connect-feature-api.md) |

Full end-to-end order (sources → build): [`../full-pipeline.md`](../full-pipeline.md).

### Typical loop

1. **Ingest** (or skip if analyze does it) → `ai_specs/api/source/`
2. **Analyze** or **reanalyze** → `features/*/gaps.md` + `edit-brief.md`
3. **Pack** → dated archive under `handoff/` + 3-line pointer in `COLLECTION_HANDOFF.md` ← **send the archive**
4. Owners answer questions + apply **collection** edits in Apidog/Postman
5. **Reanalyze** → pack again to confirm gaps closed
6. **Test & capture** (once endpoints are callable) → save real success/error examples into the collection + a redacted log under `features/*/captured/`

### Where the handoff file is

```text
<app-repo>/ai_specs/api/handoff/COLLECTION_HANDOFF-YYYY-MM-DD.md
```

Pointer only: `ai_specs/api/COLLECTION_HANDOFF.md` (3 lines, never a full copy).

That file is **collection-specific** (names the Apidog module / Postman collection). Listed edits are **collection/doc changes**, not a blanket “change API server code” request. Questions may still need real API or product answers — each question says so.

Per-feature drafts (team/AI; usually do not send alone):

```text
ai_specs/api/features/<feature>/edit-brief.md
```

## Contents

| File | Topic |
|------|--------|
| [`ingest-collection.md`](ingest-collection.md) | MCP or local file → durable snapshot + inventory seed |
| [`analyze-collection.md`](analyze-collection.md) | Full analysis, feature map, gaps, edit-briefs |
| [`reanalyze-collection.md`](reanalyze-collection.md) | Diff-driven update when the collection changes |
| [`feature-api-report.md`](feature-api-report.md) | Deep dive / refresh for one feature |
| [`pack-collection-handoff.md`](pack-collection-handoff.md) | Dated archive + 3-line pointer in `COLLECTION_HANDOFF.md` |
| [`test-and-capture.md`](test-and-capture.md) | Run endpoints, capture real success/error responses, save examples into the collection |
| [`backend-contract.md`](backend-contract.md) | `/backend-contract` request / check / apply / intake |
| [`connect-feature-api.md`](connect-feature-api.md) | `/connect-api`: plan, test, connect, check on a device, bug review, retest |

## References

- Templates: [`../../templates/api/`](../../templates/api/_index.md)
- App README skeleton: [`../../templates/api/api-readme.md`](../../templates/api/api-readme.md)
- BRD cross-check: [`../product-analysis/brd-analysis.md`](../product-analysis/brd-analysis.md)
- Expected needs input (Service-not-found detection): [`../product-analysis/screen-data-analysis.md`](../product-analysis/screen-data-analysis.md) → `ai_specs/api/screen-requirements/`
- Build specs (separate): root `ai_specs/features/<feature>/` via [`../feature-delivery/make-plan.md`](../feature-delivery/make-plan.md) — do not put `plan.md` under `api/features/`.
- Layer map: [`../../templates/specs/spec-index.md`](../../templates/specs/spec-index.md)
- Workflow layout: [`../README.md`](../README.md)

**Naming:** `ai_specs/api/analysis/workflows.md` = API **journeys**. This folder (`workflows/api-analysis/`) = agent **playbooks**.

