# A store section draws the notes its answer calls for, and badges on matching cards

## Why

Buildiq's Templates page becomes a store page with sections (ConductionNL/buildiq#2876). Three things the old gallery did still had no place on a section:

- A shared catalogue that is configured but cannot be reached showed a warning. Its route answers an empty list with `outcome: store_unreachable`, the same shape as no catalogue at all, so a `hideWhenEmpty` section left itself out and an administrator saw the "connect a catalogue" setup note instead.
- A rate-limited GitHub search showed a hint above the cards.
- An organisation template carried an "Organisation template" badge.

## What changes

- `notes` (`[{ when, equals?, type?, text }]`): a note is drawn above the cards when the response's value at the path `when` equals `equals`, or, without `equals`, is truthy. A section that shows such a note is not left out by `hideWhenEmpty`, so its setup note stays for the case it is meant for.
- `badges` (`[{ when, equals?, label }]`): a pill on each card whose item matches the same kind of rule.

Builds on `store-section-availability` (ConductionNL/nextcloud-vue#3849).
