# Proposal: settings-reads-shared-across-sections

## Why

PERF-HANDOFF (help-dossiq-3, 29 Nov 2026): dossiq's admin settings page is over the settings floor. It reads
`GET /apps/dossiq/api/settings` 5 times on #system and 6 times on #advanced. Each CnSettingsFieldsSection sends one
GET per distinct read target, but it only dedupes reads inside its own section, so every card on the same target sends
its own copy of the same request.

## What changes

- A small module, `sharedSettingsRead(url, request, { fresh })`, shares one in-flight GET per URL. Only the pending
  promise is shared. A read that starts after the first one answered sends a new request, so stored values are never
  stale.
- CnSettingsFieldsSection's `load()` reads through it. A quiet reload (after a save or an action with `reload`) passes
  `fresh`, so it never joins a read that started before the write.
- The helper is exported, so an app's own admin root that reads the same target (dossiq `AdminRoot`
  loadRegisterConfiguration) can join the sections' read (lever b, in the app).

## Not in this change

- No settled cache, no new props, no change to what a section shows or saves.
- Deferring the reads of cards below the fold (lever c).
