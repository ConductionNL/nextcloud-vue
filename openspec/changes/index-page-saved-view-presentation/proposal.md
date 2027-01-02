# A saved view opens in the presentation it was saved with

## Why

OpenRegister's `tables` page (`SearchIndex`) shows an open saved view in the presentation it was saved with: table, cards, board, calendar, tree or gallery, each with its own settings. CnIndexPage already stores a view's presentation (CnSavedViewPresentationDialog), but applying a view restores only its filters, search, sort and columns. The `tables` page cannot become a manifest index page (ConductionNL/openregister#21666) until applying a view also restores how it is shown.

## What changes

- Applying a saved view switches to the view mode of its `presentation.viewType`, when the page offers it. OpenRegister's `kanban` maps to `board`.
- A view without a presentation, or with a mode the page does not offer, keeps the reader's mode.
- Next: the board, calendar and gallery read the applied view's own settings before the page config.

## Out of scope

Editing a view's presentation (CnSavedViewPresentationDialog already does that).

Story: ConductionNL/nextcloud-vue#3874
