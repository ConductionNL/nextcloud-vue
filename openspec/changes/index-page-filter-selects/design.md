# Design

- **Placement.** The `before-search` slot of CnActionsBar (added for the segment switch) renders in both looks, so
  the selects stand where the board draws them: after the segment switch, before the search field.
- **Filter path.** `onFilterEvent({ key: field, values })`, as the board view's narrowing select and the filter strip
  do. No new fetch logic.
- **Referenced options** reuse `referenceTargetOf` and `fetchReferenceObjects` (boardReferenceColumns), as the board
  narrowing select does. The load runs when the entries, the register or the schema change.
- **Not a sort select.** The board's "Sortering: Termijn" stays out: the toolbar sort select is deprecated on purpose
  (the table sorts by its headers, other views by the side panel's Sort section).
