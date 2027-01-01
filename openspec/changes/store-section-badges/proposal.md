# A section note keeps its section drawn, and cards carry badges

## Why

Buildiq's Templates page becomes a store page with sections (ConductionNL/buildiq#2876). Two things of the old gallery still had no place after `store-section-notes`:

- A shared catalogue that is configured but cannot be reached showed a warning. Its route answers an empty list with `outcome: store_unreachable`, the same shape as no catalogue at all, so a `hideWhenEmpty` section left itself out, the warning note with it, and an administrator saw the "connect a catalogue" setup note instead.
- An organisation template carried an "Organisation template" badge on its card.

## What changes

- A section that shows a note is not left out by `hideWhenEmpty`; its setup note stays for the case it is meant for.
- `badges` (`[{ when, equals?, unless?, label }]`): a pill on each card whose item meets the same kind of condition as a note.

Builds on `store-section-notes` (ConductionNL/nextcloud-vue#3852).
