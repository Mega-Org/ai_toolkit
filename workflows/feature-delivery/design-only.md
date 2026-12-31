# Design-only delivery (pre-contract)

Checklist for features that have **Figma + BRD but no backend contract**. Specs carry a **proposed** API shape and logic, code runs on fakes, and the real contract replaces both later. Human guide: [`../../docs/workflows/design-only-guide.md`](../../docs/workflows/design-only-guide.md). Shape rules: [`../../patterns/data/design-only-api-shapes.md`](../../patterns/data/design-only-api-shapes.md).

**Commit:** false (default). `--commit` asks first.

## When

- Use: the design KB covers the feature, and there is no `ai_specs/api/features/<feature>/` and no agreed contract row.
- Do not use: a contract or collection exists. Run normal `make-plan` instead. Never mix proposed and agreed fields in one operation.

## Spec (make-plan `--design-only`)

README `## Contract` gets a **`### Proposed API (design-only)`** block. Paths stay `TBD(backend)`. Per operation:

- Name (`GetHomeHub`, `SaveWellnessDay`), method intent (read/write), paged yes/no.
- Inner `data` JSON with Figma sample values (the envelope is shared, so do not repeat it).
- Field → Figma node or BRD rule. A field with no source is a blocker, not a guess.
- Empty/error rows: what each empty, 4xx and `key` means on this screen.

Also in the README: entities + one model each, Feature Logic (app / producer such as dashboard or admin / BRD), named TBDs (`TBD(backend|product|design)`).

## Rules

1. Do not invent formulas, catalogs, copy, colors or paths. Unknown → `TBD(owner)` after the ask gate.
2. Source order: agreed reply > newer design/API > BRD (gap-fill only). If design and BRD conflict, ask.
3. One read per screen where possible (hub payload). Split only when the UX needs partial reload (see shapes pattern).
4. Backend owns display data: labels, categories, catalogs, CMS text, computed percents. Client owns layout and l10n chrome only.
5. Fixtures are self-consistent: dates match weekdays, counts match list lengths, `n من m` fields both exist.
6. Each feature lists the design frames it still needs (empty, error, dialogs) as `TBD(design)`.

## Code (implement-phase)

- Data/domain phase: fixtures = the README's proposed JSON, verbatim. Fake = private flag on the remote `*Impl` ([`feature-data-layer.md`](../../patterns/data/feature-data-layer.md) → *Design-only fake*). Repository, use cases and cubits never branch on fake.
- UI phase: shimmer while the fake delay runs; end the phase with a Figma design review of the touched screens.

## Exit (contract lands)

1. `/backend-contract request <feature>`: the proposed JSON is the request body.
2. Reply → `/backend-contract check <folder>` (diffs reply vs Proposed API into `gaps-N.md`) → agreed → `/backend-contract apply <folder>`.
3. README: replace `### Proposed API` with the contract link; diff fields; update models.
4. Set that datasource's `_useFake = false`. Remove fixtures when HTTP is verified.
5. INDEX row: API column → contract link.

When the API is callable, `/connect-api <feature>` runs steps 3–4 with live tests: [`../api-analysis/connect-feature-api.md`](../api-analysis/connect-feature-api.md).

## Done when

Every screen in the design KB maps to a phase, every proposed field has a source, every gap is `TBD(owner)`, and the exit steps are listed in `plan.md` as a final phase.
