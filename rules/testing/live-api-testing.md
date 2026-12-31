# Live API testing

For `/connect-api` only. Other workflows keep "no tests unless asked" ([`_index.md`](_index.md)).

## Must

1. **API before screens.** A screen test on a broken service proves nothing.
2. **Cover through the API:** every status, wrong input, no session, wrong role, empty list.
3. **Cover on screen:** the main flow, each different status view, the important errors, loading and empty, in every language of the app.
4. **Real results only.** "Passed" needs an answer or a screen that was seen in this run. Otherwise write "not tested" and why.
5. **Expected comes from the specs**, not from what the server answered.
6. **Update existing code tests** that the new API breaks. New ones only with `--unit-tests`.
7. **Screenshot** every bug that can be seen.
8. **Look for the cause** before naming the owner: compare the raw answer with the screen. Right answer and wrong screen: app bug. Wrong answer: backend bug.

## Must not

1. Type, store or print a password, code or token. **A person signs in**; `api-test login` and the app keep the session.
2. Send a write that the approved plan does not list, or any write to a server that is not a test server.
3. Pay, or type card data. The person does it, after the backend confirmed the test mode.
4. Hide a backend bug with a workaround in the app, unless the person approved it.
5. Put personal data, tokens or server addresses with tokens in specs, reports or screenshots.

## Devices

| Case | Device |
|---|---|
| Default | iPhone simulator |
| `--android` | Android emulator too |
| `--real-device`, or push, camera, payment, release check | Real phone: prepare the build and numbered steps, the person taps and reports |
| `--no-device` | None. Results say "screens not tested" |

Start the build from the current source before judging a screen.

## Dashboard and error logs

- The person signs in. The AI does only the actions in the plan.
- Prefer the test accounts and orders of this project. Never change a record that the tests did not create, unless the plan names it.
- A server log viewer (for example Telescope) is read only, and only for the request that failed. Copy the error and its place, not the headers or the data of users.

## Statuses that need time

Expired, overdue, reminder: ask the backend for ready data or a way to trigger them. Until then "not tested".

## Bug states

| State | Meaning | Next |
|---|---|---|
| New | Found, waits for the review | Person approves |
| Approved | App bug to fix, or report to send | Fix, or person sends |
| Waiting for backend | Report sent | Backend answers |
| Ready to retest | Backend says it is fixed | `--retest` |
| Closed | Tested again and passed | – |
| Reopened | Tested again and failed | Back to its owner |
| Won't fix | Person decided | – |

**Only a passed test closes a bug.** `gaps.md` holds differences found by reading; `bugs.md` holds what a test proved. A proven gap links to its bug.
