---
kind: code
---

# Proposal: index-page-segment-switch

## Summary

Board frankendesk/DqCases (design-system `screens-src/frankendesk`) draws a segmented switch "whose cases" in the
toolbar of the case list: Mijn zaken, Team werkplekken, Alles, with Mijn zaken pressed. It narrows the list on a
second axis next to the state tabs (Open, Wacht op organisatie, Afgerond, Alles): the tabs pick the state, the switch
picks the owner, and both apply at once. An index page has one quick-filter axis today, so an app cannot draw it.

A new opt-in page option `segmentFilters` (`pages[].config.segmentFilters`) draws such a switch. Without it nothing
changes.

## Scope

- `CnIndexPage` prop `segmentFilters`: `[{ label, filter, default? }]`, drawn as a segmented button group
  (`role="group"`, one `aria-pressed` button per entry) at the start of the toolbar row that holds the search.
- The pressed entry's `filter` is merged into every fetch after `filter` and before the quick-filter tab, so a tab
  and a segment narrow together; the quick-filter tab counts count within the pressed segment.
- `segmentFiltersLabel`: the group's accessible name.
- The pressed entry is kept in the route query (`_segment`), so a reload and the back button keep it.
- Labels go through the host's translation, as quick-filter labels do.

## Out of scope

- The filter selects of the same board (Zaaktype, Status, Sortering): a separate change.
- Saved views: a saved view does not store the segment in this change.
