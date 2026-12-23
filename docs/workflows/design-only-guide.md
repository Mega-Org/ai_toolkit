# Design-only guide (how to work before the API exists)

Checklist for agents: [`../../workflows/feature-delivery/design-only.md`](../../workflows/feature-delivery/design-only.md). Shapes: [`../../patterns/data/design-only-api-shapes.md`](../../patterns/data/design-only-api-shapes.md).

## When you are in this mode

You have Figma (and maybe a BRD), but the backend has not agreed on any endpoint. You still want to:

1. write specs with entities, logic and the JSON you **expect**,
2. build data/domain + UI against fake data,
3. hand the backend a ready request, then swap to real HTTP feature by feature.

## The loop (one feature at a time)

```text
analysis (once)      figma-analysis → screen-data-analysis   (design KB + expected needs)
1. plan              /feature-make-plan <feature> --design-only
2. review            you read README (Proposed API + TBDs) → answer the ask gate
3. ask backend       /backend-contract request <feature>      (optional now, required before swap)
4. data/domain       /feature-implement-phase <feature> next  (fixtures + _useFake)
5. UI                /feature-implement-phase <feature> next  (shimmer → fake data → Figma review)
6. contract swap     /backend-contract apply <folder> → last phase: _useFake = false
```

Repeat per feature in dependency order (shared types first, then the features the hub imports, then the hub).

## Step by step, at your pace

- **One phase per command.** `next` runs only the first `pending` phase, then stops with a handoff and the exact next command. Nothing continues without you.
- **Stop anywhere.** Status lives in `ai_specs/features/<feature>/plan.md`. Come back later with the same command.
- **Choose the phase.** `/feature-implement-phase <feature> 2` runs phase 2 only.
- **Several phases unattended.** `/autopilot-plan <feature>` (Direct, no commits). Use it only after you trust the plan.
- **Change your mind.** Edit README/plan by hand, or rerun `/feature-make-plan <feature> --design-only` (Mode A refreshes `plan.md` only).
- **Commits.** Never automatic. Add `--commit` and approve the shown files.

## What "must" happen

- Every proposed field points to a Figma node or BRD rule. If it doesn't, the agent asks: answer it, or say `TBD(owner)`.
- Fake data = README JSON. Edit JSON in the README first, then code follows.
- Repository, use cases and cubits never know about fake. Only the remote datasource has `_useFake`.
- Every UI phase ends with a Figma review.
- Before release: every feature is swapped or still debug-only fake (`&& kDebugMode`). Decide per app.

## Reading the README

| Section | Meaning |
|---------|---------|
| `### Proposed API (design-only)` | What we will ask the backend for. Not agreed. |
| `TBD(backend)` | Path / error key / rule the backend must answer |
| `TBD(product)` | Business decision (formula, who toggles, eligibility) |
| `TBD(design)` | Missing frame (empty, error, dialog) |

## After the contract arrives

`/backend-contract check <folder>` diffs reply vs proposed. Then `apply`, then run the **Contract swap** phase. Only that feature flips. Others keep faking.
