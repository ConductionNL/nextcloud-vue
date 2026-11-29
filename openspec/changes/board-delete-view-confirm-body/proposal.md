# Proposal: board-delete-view-confirm-body

## Why

dossiq saved-filters-manage-and-defaults (REQ-SVM-02, board DqFilterVerwijderen) words the delete-view confirm
"De weergave verdwijnt uit uw lijst en uit het menu links. De zaken zelf blijven staan. Dit kunt u niet ongedaan
maken." The library read "De weergave "<name>" verdwijnt …. Wat erin staat, blijft bestaan. …": the name twice in the
board look (the subtitle already carries it, board-delete-view-confirm-header) and a generic noun where the board
names what the page lists. dossiq's e2e `case-views-manage.spec.ts` keeps that check as a fixme until this lands.

## What changes

- In the board look the confirm's sentence reads "The view leaves your list and the menu on the left."; the
  Nextcloud look keeps naming the view in the sentence.
- A page may say what stays in its own words: `savedViewDeleteStays` (manifest `config.savedViewDeleteStays`),
  translated through the app's catalogue, followed by "This cannot be undone.". Without it the sentence stays
  "The items themselves stay. This cannot be undone."
