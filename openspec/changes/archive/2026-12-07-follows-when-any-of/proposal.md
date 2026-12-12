# A following card's condition can be a list of conditions

## Why

dossiq's case-type Fields tab (board DqCaseTypeFields) draws the "Keuzelijst"
card for a field whose options are its own list, and also for one whose options
come from an OpenRegister concept scheme ("Bron van de opties: Begrippenlijst").
The card's `follows.when` takes one condition, and `visibleWhen` has no
"any of" combinator, so a field bound only to a concept scheme gets no card.

## What changes

- `follows.when` may be a list of conditions; a row matches when any of them holds.
- One condition stays as it was.

## Impact

`src/utils/widgetSelection.js` (`followedRow`), its test, the
CnFollowingWidgetHost doc. Backwards compatible.
