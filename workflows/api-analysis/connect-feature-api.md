# Connect features to the live API

Checklist for `/connect-api`. Takes features that run on fake data (or on an old contract) and connects them to the delivered API, tested. Human guide: [`../../docs/workflows/connect-api-guide.md`](../../docs/workflows/connect-api-guide.md). Test rules: [`../../rules/testing/live-api-testing.md`](../../rules/testing/live-api-testing.md).

**Commit:** false (default). `--commit` shows the files and a message, and asks.

## When

- Use: the API is callable, and `ai_specs/api/features/<feature>/` exists. If it is missing, run [`feature-api-report.md`](feature-api-report.md) for that feature first.
- Do not use: there is no callable API. Stay on fakes ([`../feature-delivery/design-only.md`](../feature-delivery/design-only.md)).

## The cycle

| Step | Who |
|---|---|
| 1. Prepare and plan | AI |
| 2. **Plan review** (skipped with `--go`) | Person |
| 3. Test, connect, check | AI |
| 4. **Bug and decision review** | Person |
| 5. Fix what was approved, retest | AI |
| 6. **Final review** | Person |

## `setup`

1. Copy each missing file, never overwrite: [`app-map.md`](../../templates/api/app-map.md), [`status-map.md`](../../templates/api/status-map.md) and [`bugs.md`](../../templates/api/bugs.md) to `ai_specs/api/`; [`api-test.config.json`](../../templates/api/api-test.config.json) to `tool/api/api-test.json`.
2. Fill them from what the app already has: specs, collection, code, an existing test script. Do not ask for anything that can be found.
3. Check that the private folder is ignored by git.
4. Link the new files in `ai_specs/api/INDEX.md`.
5. Report what is missing in one list, each with what it blocks.

## 1. Prepare and plan

No app code and no server data changes in this step.

1. **Load per feature:** `ai_specs/api/features/<feature>/` (`endpoints.md`, `gaps.md`, `scenarios.md`), the feature's `README.md` Contract and `memory.md`, its open rows in `bugs.md`.
2. **Group.** Suggest features to run together when they share the same data, need each other's result, or belong to one journey (`ai_specs/api/analysis/workflows.md`). Name the reason. Two or three features in a run; split a longer list and show the order. Warn when a needed feature is not connected yet.
3. **Missing items.** Check sessions (`api-test sessions`), test data and links. Ask once, in one list. Continue with everything that is not blocked.
4. **Safe reads:** `api-test read <feature>`. Correct `endpoints.md` where the live answer differs.
5. **Statuses:** update the feature's rows in `status-map.md`.
6. **Scenarios:** complete `scenarios.md` ([template](../../templates/api/feature-scenarios.md)).
7. **Write the plan** from [`connect-plan.md`](../../templates/api/connect-plan.md) to `ai_specs/api/runs/YYYY-MM-DD-<features>.md`. Every decision has a recommended answer.
8. Show the plan and stop. `--plan-only` ends here. `--go` continues, but only with decisions that are already answered; an open one goes to the review list and its part is not built.

**The approved plan is the permission** for the writes and dashboard actions it lists, on the server it names, for this run. Anything else is asked for.

## 3. Test, connect, check

One feature at a time, in the plan's order.

1. **Test the API:** the planned scenarios, errors included. A result that differs from what is expected becomes a bug row.
2. **Connect:** `data/` first (paths, models, mappers), then switch the fake off. Domain and presentation change only where the plan says so. Shared pieces of a group once. Load the `data` cards of [`LOADMAP.md`](../../LOADMAP.md).
3. **Analyzer**, and the existing code tests that the new API broke. No new ones without `--unit-tests`.
4. **Screens** on the device by the test rules.
5. **Across the group:** the whole journey through all roles, dashboard steps included.
6. **Write results** to `ai_specs/api/features/<feature>/results.md` as you go, not at the end.
7. A bug does not end the run. Mark its scenarios "blocked by <id>" and continue with the rest.

Mapping mistakes in code written in this run are part of connecting: correct them. Every other bug waits for the review.

## 4. Bug and decision review

One list for the whole run, then stop:

| # | Type | Problem | Best solution | Other option | You |
|---|---|---|---|---|---|
| A1 | App bug | | | | Approve / change |
| B1 | Backend bug | | | | Approve the report |
| D1 | Decision | | | | Choose |

Above it: passed, failed, blocked and not tested, as counts per feature.

## 5. Fix and retest

1. Fix only what was approved. Test again only what the fix can touch.
2. Write approved backend bugs as one report in `ai_specs/handoff/YYYY-MM-DD-backend-bugs/`, with screenshots and without personal data. The person sends it. Then the state is "Waiting for backend".
3. Save the check of each backend bug: `api-test call .. --expect <code> --check <id>`.
4. Save real examples, cleaned, to the app's own collection when `app-map.md` names one. Never change the backend's collection.

## 6. Final review

Report the results, the changed files, the open bugs and what was not tested. A feature with an open backend bug is "done, except B1", never "done".

## `--retest`

1. Take the ids given, or every bug that is "Ready to retest".
2. `api-test retest <ids>`; a write needs a yes for this retest.
3. API passed: check the screens that it blocked. Both passed: "Closed" with the date. Failed: "Reopened" with the new answer.
4. Update `results.md` of the features it touched.

## Stop and ask

Even in the middle of a run, stop for: a password or code; a payment; a permanent delete; base or protected code; a server that is not the one in the plan or may hold real users; a problem that blocks every remaining step.

## Budgets

- Read differences, not whole answers: `api-test` prints only what differs.
- Reuse sessions, accounts and orders of earlier runs. Record their ids with `api-test set`.
- Read screens as text. Take screenshots for design checks and bugs.
- API before screens. Retest only what changed.
- Plan ≤ 8 KB. `results.md` ≤ 6 KB. Closed bugs move to `ai_specs/api/history/`.

## Done when

- Every planned scenario has a result: passed, failed, blocked by an id, or not tested with the reason.
- No fake data source is left on in the connected features.
- Every bug is in `bugs.md` with its state.
- `plan.md` of the feature: the contract swap phase has the true status.
- The person has seen the final review.
