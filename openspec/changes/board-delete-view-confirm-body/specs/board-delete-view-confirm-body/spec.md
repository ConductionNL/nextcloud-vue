# board-delete-view-confirm-body Delta

**Status**: proposed
**Scope**: nextcloud-vue
**OpenSpec changes**:

- [board-delete-view-confirm-body](../../)

## Purpose

The delete-view confirm's sentence is worded as the board draws it, in the app's own words for what stays.

## ADDED Requirements

### Requirement: The delete-view confirm says what stays in the app's words

CnIndexPage's delete-saved-view confirm SHALL, in the board look, start with "The view leaves your list and the menu
on the left." without the view's name (the subtitle names it); in the Nextcloud look it SHALL name the view in that
sentence. When the page gives `savedViewDeleteStays`, the confirm SHALL say that sentence, translated through the
app's catalogue, followed by "This cannot be undone."; without it the confirm SHALL say "The items themselves stay.
This cannot be undone."

#### Scenario: A case list deletes a view in the board look

- GIVEN the Cases page in the board look with `savedViewDeleteStays` "The cases themselves stay."
- WHEN the reader deletes their view "Zin"
- THEN the confirm reads "The view leaves your list and the menu on the left. The cases themselves stay. This cannot be undone."

#### Scenario: A page without its own sentence

- GIVEN a page in the Nextcloud look without `savedViewDeleteStays`
- WHEN the reader deletes their view "Mine"
- THEN the confirm reads "The view "Mine" leaves your list and the menu on the left. The items themselves stay. This cannot be undone."
