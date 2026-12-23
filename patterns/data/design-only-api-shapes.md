## Agent card

**LOADMAP tags:** `design-only`
**Read rest of this file:** yes when writing a `### Proposed API` block; no during UI-only phases.

### Must
- Shape `data` from the design: every field traces to a Figma element or BRD rule.
- Backend sends display data (labels, chips, catalogs, CMS, percents). The client never hardcodes names or numbers seen on a frame.
- Wire values are machine values: ISO dates, English enum keys, numbers. Arabic labels come from the payload or ARB.
- Media = one URL string. Empty → app default; `.svg` path → svg widget; else raster.
- Branch errors on `key` + HTTP code, not on the code alone.
- Fixtures self-consistent (dates ↔ weekdays, counts ↔ lists).

### Must not
- Invent formulas, catalogs, thresholds, error copy or endpoint paths.
- Duplicate an item type per screen. Reuse the shared entity (e.g. one exercise item for program + calendar).
- Add a `kind`/`type` field when the URL or payload already decides it.
- Compute server truth on device (points, adherence, bands, next/prev day).

### When to load the rest
- Writing or reviewing proposed JSON for a list, hub, calendar, form, CMS page or media field.

### Related (cards first)
- `workflows/feature-delivery/design-only.md`; `+data` for the fake datasource; `+pagination` for paged lists; `+enums` for wire enums.

### Card protocol
- Default: this card is enough during code phases. Use `limit: 60`.
- Read the rest when writing specs (make-plan `--design-only`).
- Do not open `INDEX.md` to rediscover this leaf.
- No `tests` tag. Do not commit unless the user asks.

# Design-only API shapes

Reusable shapes for proposing a backend contract from a design before the API exists. Each one names the **design signal** that triggers it, the **shape**, and the **client rule**.

## 1. Envelope and errors

- The shared envelope (`key`, `msg`, `code`, `response_status`, `data`) lives in the app's API guide. Specs show inner `data` only.
- `data: null` = empty. Paged objects keep `{ pagination, data: [] }`.
- Same HTTP code, different `key` = different UX (e.g. `423 blocked` → clear session + blocked screen; `423 fail` → OTP locked, disable form). List every `key` the screen handles in its empty/error rows.

## 2. Hub screen (dashboard / home)

Signal: one screen shows slices of several features (greeting, rings, badges, cards).
Shape: one read `{ patient, rings, badges[], programs[] }`. Each slice reuses that feature's entity (not a home-only copy).
Client: one shimmer, one request. "See all" goes to the feature's own read. An empty slice is an empty array, never a fake row.

## 3. Backend-driven filter chips / categories

Signal: a horizontal chip row above a list (الكل + topics).
Shape: `[{ "id": null, "name": "الكل", "is_all": true }, { "id": 2, "name": "…", "is_all": false }]`. The "all" chip comes from the backend, first.
Client: never hardcode chip names. Selected `is_all` → omit `category_id`. Chip change → list page 1. RTL horizontal scroll.

## 4. Paged list + detail

Signal: unbounded list (inbox, articles, history).
Shape: list item = summary entity; detail = `Detail extends Summary` with extra fields. Read time, counts → numbers (client wraps the unit in l10n).
Client: shared pagination controller; fake page 1 has items, page 2+ empty. Unpublished/forbidden detail → 404 handled as not found.

## 5. Media fields

Shape: `media_url` / `image` / `icon_url` string or null. Video: `video_url` required for the player, thumbnail optional.
Client: one helper decides default / svg / raster from the path. No per-screen media logic.

## 6. Dates, times, weekdays

- Timestamps: ISO-8601 UTC (`2026-12-23T12:40:00Z`). Relative copy ("منذ 5 دقائق") is client formatting.
- Days: `YYYY-MM-DD`. Weekdays: English keys (`sunday`…), parsed by the app's weekday enum. Never Arabic labels on the wire.
- Schedules: the author may send weekdays + duration; the backend also expands concrete dates. The client binds dates.

## 7. Calendar / range + day

Signal: month/week grid + a selected-day panel.
Shape: `GetRange(view, from, to, date)` → compact `days[]` (`date`, counts) + full `day` for the selected date. `GetDay(date)` → panel only.
Client: first open = one call (default today). Tap a day → panel-only reload, grid stays. Change month/view → new range.

## 8. Backend-driven form catalog (metrics, surveys)

Signal: repeated cards with title, icon, info text, slider/ring, bands.
Shape: `metrics[]` with stable English `key`, all copy, `slider_min/max`, `percent`, ideal range, `higher_is_better`, `bands[]`; plus day flags `is_today`, `can_edit`, `has_entry`, `prev_date`, `next_date`.
Client: card count = list length. Save sends all keys. Past day = read-only. Chevrons use `prev_date`/`next_date` (null disables); no client date math.

## 9. CMS contact / static content

Signal: support phone, email, intro text, legal pages.
Shape: `{ intro, phone, email }`; legal = existing static-page read.
Client: missing value → hide that row. Phone/email open the system launcher. Write form sends only what the user typed; the session identifies the user.

## 10. Progress and counts

Signal: `n من m`, `%`, rings, `5/6`.
Shape: send both numbers (`executed_count`, `required_count`) and the server percent. Missing chart bar → `percent: 0`.
Client: display only; never derive a percent the server did not send.

## 11. Feature flags on payload

Signal: a feature that can be off per user (gamification, rewards).
Shape: `enabled: bool` on that feature's read. A hub slice must say whether it is gated.
Client: hide the slice/entry when disabled; who toggles it is `TBD(product)` until stated.

## 12. Gaps checklist (write as TBD, do not fill)

Empty states, offline, success toasts, dialogs missing from the design; formulas; who produces the data (dashboard/admin); deep-link route per notification type; page size; edit-after-save; unknown user / inactive account flows.
