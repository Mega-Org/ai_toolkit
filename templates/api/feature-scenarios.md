# Live test scenarios: `<feature>`

Copy to: `ai_specs/api/features/<feature>/scenarios.md`

Expected comes from the specs, not from the server's answer. Results go to `results.md`, never here.

| # | Kind | Where | Precondition | Do | Expected |
|---|------|-------|--------------|----|----------|
| 1 | READ / WRITE | API / screen / dashboard | | | status, key, what the person sees |

Cover: main flow · each status · wrong input · no session · wrong role · empty · each language on screen.

## Journeys with other features

| # | Features | Steps | Expected |
|---|----------|-------|----------|
| J1 | | role: action → role: action | |
