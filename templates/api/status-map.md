# Status map

Copy to: `ai_specs/api/status-map.md`

Last updated:

The real server statuses. Business meaning stays in `ai_specs/brd/analysis/statuses.md`; do not repeat it here.

**Seen:** `live` = the server answered it · `doc` = only in the collection · `missing` = the business needs it, the server has none.

## `<record, e.g. Order>` — field `<status.name>`

| Server value | Business key | Seen | Changed by | Next | `<Role 1>` sees | `<Role 2>` sees | Dashboard shows |
|--------------|--------------|------|------------|------|----------------|----------------|-----------------|
| | | live / doc / missing | role + action, or time | | text, buttons | | |

Unknown value: the app shows a neutral state and does not crash.
