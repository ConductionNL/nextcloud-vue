# A store section shows the notes its answer asks for

## Why

Buildiq's Templates page becomes a store page with sections (ConductionNL/buildiq#2876). One thing the old gallery did has no place on a section yet: when GitHub rate-limits anonymous browsing, the gallery said so above the GitHub cards, and pointed a reader without their own GitHub credential to the credentials settings. The search route already answers with `rateLimited`, but a section draws only its items.

## What changes

- `notes` (`[{ when, equals?, unless?, text, type? }]`) on a section. After each read, a note shows above the cards when the answer's `when` path is truthy (or, with `equals`, holds exactly that value) and its `unless` path is not. `type` is `info` (default), `warning`, `error` or `success`.
- No note shows while the section loads, after a failed read, or when the route answers with a bare list.

Builds on `store-section-availability` (ConductionNL/nextcloud-vue#3849).
