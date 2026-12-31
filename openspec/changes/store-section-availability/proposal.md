# A store section can mark an item unavailable and point to its setup

## Why

Buildiq's Templates page becomes a store page with sections (ConductionNL/buildiq#2876). Two things the old gallery did have no place on a section yet: a GitHub repository without a readable descriptor showed a badge and no Install button, and an administrator without a shared catalogue saw a note that pointed to the setup step that connects one.

## What changes

- `fields.available` names an item path. An item where it reads `false` keeps its card, without the action, and shows `unavailableLabel`.
- `setupNote` (`{ text, linkLabel?, linkRoute? }`) is drawn in place of a section that `hideWhenEmpty` leaves out. The app writes it into the section at boot only for a reader who may do the setup.

Builds on `store-page-sections` (ConductionNL/nextcloud-vue#3846).
