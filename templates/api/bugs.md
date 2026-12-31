# Bugs

Copy to: `ai_specs/api/bugs.md`

Proven by a test. Differences found by reading stay in each feature's `gaps.md`. States: `ai_toolkit/rules/testing/live-api-testing.md`. Ids are never used again: `A` app, `B` backend.

## Open

| ID | Feature | Problem | State | Since | Blocks |
|----|---------|---------|-------|-------|--------|
| | | | New | YYYY-MM-DD | scenarios, screens |

## Details

### `<ID>` — `<short title>`

- **Steps:**
- **Request:** `METHOD path`, role, fields without personal data
- **Expected:** … (source: spec or decision)
- **Real:** status, key, message
- **Best solution:**
- **Other option:**
- **Server error:** message and place from the log viewer, or "not available"
- **Screenshot:**
- **Check:** `api-test retest <ID>` / by hand
- **Changes:** YYYY-MM-DD state, one line each

## Closed

Move to `ai_specs/api/history/bugs-YYYY.md` at the end of a run: ID, problem, closed on, proof.
