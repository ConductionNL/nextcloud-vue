# An index page draws a gallery of cover images

## Why

OpenRegister's `tables` page has a gallery view: each record as a card with its cover image. CnIndexPage has no such view, which is one of the two gaps that keep the page a hand-written view (ConductionNL/openregister#21666, split into ConductionNL/nextcloud-vue#3869).

## What changes

- `viewModes` may list `gallery`. The segment is offered only when the page declares `config.gallery`.
- `config.gallery` names `coverField`, `titleField`, `cardFields` (at most four) and `cardSize` (`small`, `medium` or `large`).
- The cover is a file, a list of files or an image URL. A file becomes a preview thumbnail through the record's own file route. Without `coverField`, the schema's own image is used.
- OpenRegister's `src/services/galleryCards.js` moves into the library as `src/components/CnIndexPage/galleryCards.js`, with its tests.

## Impact

CnIndexPage (a prop, four computed values, one view branch), CnActionsBar (the Gallery segment). Pages that do not list `gallery` are unchanged.
