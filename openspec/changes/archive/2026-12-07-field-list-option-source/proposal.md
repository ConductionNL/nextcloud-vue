# A choice list can take its options from a concept scheme

## Why

dossiq's case-type Fields tab (board DqCaseTypeFields) draws, under the Keuzelijst card's options, "Bron van de opties"
with a switch "Eigen lijst | Begrippenlijst": with Begrippenlijst the options come from an OpenRegister concept scheme.
Since follows-when-any-of the card follows a field bound to a scheme, but it then says "This field has no options yet"
and offers no way to bind or unbind a scheme.

## What changes

- `CnFieldListWidget` `variant: "options"` takes `source`: a switch between the own list and a concept scheme stored in
  one field of the record, a scheme picker, and the chosen scheme's concepts listed read-only.
- Choosing a scheme saves that field with one PATCH; switching back clears it and keeps the own options.
- Both set: the scheme wins and the card warns (dossiq REQ-PDM-03).

## Impact

`src/components/CnFieldListWidget/` (new `CnFieldListOptionSource.vue`), its test, the widget doc. Backwards compatible:
without `source` nothing changes.
