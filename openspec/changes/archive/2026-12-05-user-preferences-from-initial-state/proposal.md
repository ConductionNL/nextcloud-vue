# Proposal: user-preferences-from-initial-state

## Why
Every list page built on CnIndexPage reads the reader's column layout with
`GET /apps/{appId}/api/preferences/columns.<list>` at mount, and every other
`useUserPreferences().read()` (landing page, menu order, notepad, ...) is a
request of its own. Each one is a whole Nextcloud request (~40-65 ms of php
CPU on the sandbox reference stack) in the page's boot wave, where the
requests of one page compete for the same php-fpm workers (ADR-124: a page's
API phase costs about the sum of its requests' CPU).

## What changes
- A page MAY carry the reader's stored preferences of the app in its initial
  state, `user_preferences` = `{ values: { <stored key>: <stored value> } }`
  (stored key = the key lower-cased to `[a-z0-9-]`, at most 64 characters, as
  the apps' preferences endpoints store it under `pref_`).
- `readUserPreference` (and so `useUserPreferences().read`, CnIndexPage's
  column layout and every other caller) answers from it without a request; a
  key absent from `values` is a preference the reader never set.
- `writeUserPreference` keeps the carried copy current, so a later read on the
  same page sees the write.
- Without the key nothing changes: every read asks the endpoint as before.

## Impact
Library only; apps opt in by providing the initial state on their page render
(OpenRegister first). No API change.
