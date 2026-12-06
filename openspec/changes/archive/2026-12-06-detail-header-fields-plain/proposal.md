# A detail header can draw its fields as one plain line

## Why

The KVK case boards (kvk/DqCaseSoleProprietorship, kvk/DqCaseAnnualAccounts) draw one muted text line beside the case-type chip and the status pill: "HR-2026-0412 · stap 4 van 5 · behandelaar Sanne Verhoeven". dossiq already has the facts in its case page config (the case number, the step progress from the case type's blueprint, the assignee), but the library draws header fields as framed chips, the step chip as "Stap 4 van 5 · 1 missed", and the assignee as a user bubble. b-thematiq found the gap on 4 Dec 2026 (state queue 02:35:04Z): layout only, the data is there.

## What changes

- CnDetailPage `headerFieldsPlain` (manifest `config.headerFieldsPlain`, default false): the header fields render as one line of muted 13px text with a middle dot between the values, no chip frames, in both looks.
- A `headerFields` entry may carry `text`: a template filled from the record as `headerMeta` is (`"behandelaar {assignee|user}"`), shown instead of the bare value; no chip when no token fills.
- A steps entry's `widgetProps.text`: a template with `{current}`, `{total}` and `{name}` that replaces the visible label ("stap {current} van {total}"). The screen-reader sentence keeps the full facts, missed steps included.
- Both templates go through the page's translate function.
- Manifest schema 2.224.0.

All opt-in; a page that declares none of it renders as before.
