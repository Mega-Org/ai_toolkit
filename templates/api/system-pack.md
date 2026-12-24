# Handoff pack: source format and layout

A pack is a self-contained folder for developers **without repo access**: full requirements, screens,
endpoints with JSON, open questions, and a Postman collection + environment. Used by
[`backend-contract`](../../workflows/api-analysis/backend-contract.md) for `request app` and `--postman`.

Starters: [`pack/shared.json`](pack/shared.json), [`pack/feature.json`](pack/feature.json).

## Layout

```text
ai_specs/handoff/
  _source/shared.json              project config
  _source/<surface>/<feature>.json one feature
  _source/questions-top.json       optional: [{ask, owner, blocks, refs:[question ids]}]
  pack/                            send this folder only
    README.md                      hand-written start page
    00-foundation.md               hand-written shared rules (errors block is filled in)
    01-data-model.md               hand-written entities
```

Build:

```bash
python3 ai_toolkit/bin/contract-pack ai_specs/handoff/_source ai_specs/handoff/pack --check
```

Generated: `pack/<surface>/*.md`, `endpoints.md`, `screens.md`, `open-questions.md`, `postman/*`.
Never edit generated files. Filters `--surface`, `--feature`, `--screen` write only feature files and
Postman; point them at a separate out folder so a full collection is not replaced by a partial one.

## `shared.json`

| Key | Notes |
|-----|-------|
| `project` | `name`, `file_prefix` (output file names), `description`, `language` (base language of the content, default `en`) |
| `surfaces` | ordered `[{key, title}]`: one per app or audience; folder names and Postman folders |
| `auth` | per caller: `label`, `token_var`, `optional`, `errors`, `gate_errors` (dropped by `gate: false`), `id_errors` (paths with an id) |
| `headers`, `environment`, `base_url` | taken from the project's real API guide. Secrets stay empty |
| `envelope`, `pagination`, `page_query` | copy the backend's shape; placeholders `$key $msg $code $data $errors $error $count $per_page` |
| `success_message`, `success_key`, `error_key`, `validation_status` | |
| `errors`, `not_found_error` | shared error cases, written once |
| `design_url` | screen link, `{node}` is replaced |
| `labels` | headings are English by default; for another `project.language`, override them here (keys as in the script's `LABELS`) |

## Language

Write titles, summaries, rules, questions and notes in the base language (`project.language`, default English).
Exact business wording, requirement quotes and UI copy may be in another language (for example Arabic),
beside the base-language text. The builder writes all text as UTF-8, unchanged.

## Feature file

`title`, `order`, `reliability` (`app-verified` only when the app's models were run against the JSON;
else `proposed` / `proposed-no-design`), `summary`, `requirements [{id,text}]`, `rules`, `screens
[{slug,node,purpose,states,actions}]`, `notes`, `questions [{id,ask,owner}]` (ids unique across files),
`endpoints`.

## Endpoint

| Key | Notes |
|-----|-------|
| `name`, `title`, `description`, `method`, `path` | ids in paths as `{{thing_id}}`. Older `title_ar` is still read when `title` is missing (feature files too) |
| `auth`, `covers`, `screens` | `screens` narrows a `--screen` build |
| `params` | `[{name, in, type, required, note}]` |
| `query`, `body`, `body_mode: "formdata"`, `files` | examples |
| `ok`, `empty`, `empty_data`, `msg` | single-object success |
| `list` | `{items, list_key, extra, paginated}` → success + empty |
| `more` | other success-like cases `[{name, code, key, msg, data}]` |
| `validation` | `{field: message}` |
| `errors` | shared ids and/or `{name, code, key, msg, data}` |
| `no_errors`, `gate` | drop shared errors |
| `save` | `{env_var: "data.token"}` stored by the Postman test script |
