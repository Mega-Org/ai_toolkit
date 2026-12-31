# Connect API guide

`/connect-api` connects features to the real API and tests them. You review three times: the plan, the bugs, and the result. In between it works alone. Checklist it follows: [`../../workflows/api-analysis/connect-feature-api.md`](../../workflows/api-analysis/connect-feature-api.md).

**Trial:** the steps may still change after the first apps use it.

## Install

From the app root. This installs only this command and leaves the others as they are:

```bash
bash ai_toolkit/setup/install-skills.sh connect-api
```

Then, once per app: `/connect-api setup`. It creates the files below from what the app already has, and lists what is missing.

| File | Holds |
|---|---|
| `ai_specs/api/app-map.md` | Server, dashboard, roles, what the AI may change |
| `ai_specs/api/status-map.md` | Each status, who changes it, what each role sees |
| `ai_specs/api/bugs.md` | Bugs and their state |
| `tool/api/api-test.json` | Settings of the test script |

## Use

```text
/connect-api authentication
/connect-api orders offers
/connect-api payments --plan-only
/connect-api --retest
```

Two or three features in a run are best. The command suggests which belong together.

## Your part

| When | You |
|---|---|
| Before a run | Sign in once per role, in the app, the dashboard and the script |
| Plan | Approve it, or change it |
| Bugs | "Approve all", or for example "A1 yes, D1 the other option" |
| Backend bugs | Send the report; say when they are fixed |
| End | Review; commit only if you want it |

## The test script

Run it from the app root. It needs Python 3 and nothing else.

```bash
ai_toolkit/bin/api-test login client
```

```bash
ai_toolkit/bin/api-test read orders
```

| Command | Does |
|---|---|
| `login ROLE` | You type the code or password; the session is saved |
| `sessions` | Shows which sessions still work |
| `set order_id=12` | Saves an id for the tests |
| `read FEATURE` | Sends the safe reads, shows only the differences from the saved examples |
| `call POST path k=v --as client --write` | One request |
| `retest B1` | Repeats a saved check |
| `statuses FEATURE` | Status values seen so far |

- Answers and sessions stay in the private folder. The script refuses to run if git does not ignore it.
- It writes only when `environment` is `test`, and only with `--write`. A delete also needs `--delete`.
- Some servers change data on a GET. List those paths in `skip_reads`.

Check the script itself: `ai_toolkit/bin/test-api-test`. It uses a small fake server on your machine.
