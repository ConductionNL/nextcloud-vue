# Tasks: competitor-parity-2026-09

The build order of the proposal as checkboxes. A box is ticked when the
named change is archived.

Closed 5 Dec 2026 (opencatalogi lane, overflow), checked against `development`:

- [x] 1 `files-browser-columns` (archive `2026-12-05-files-browser-columns`)
- [x] 2 `saved-view-as-a-place`: withdrawn, not archived. Opened in #1154,
  built in #1200 (`savedViewPlaces`), then removed on purpose in d1c4a1c2
  (2026-09-23, "a view is a lens again"), which deleted the change folder
  together with the module and the manifest key. Nothing is left to build.
  Its dependants were archived without it: `case-page-and-list-as-a-place`,
  `saved-view-tree-and-labels`, `status-board-and-date-axis`.
- [x] 3 `case-page-and-list-as-a-place` (cluster 58) (archive `2026-12-05-case-page-and-list-as-a-place`)
- [x] 4 `status-board-and-date-axis` (cluster 3, decision D5) (archive `2026-12-05-status-board-and-date-axis`)
- [x] 5 `saved-view-tree-and-labels` (cluster 3) (archive `2026-12-05-saved-view-tree-and-labels`)
- [x] 6 `working-list-row-actions` (cluster 15, decision D14) (archive `2026-12-05-working-list-row-actions`)
- [x] 7 `timeline-visibility-controls` (openregister `timeline-entry-visibility` task 2.2) (archive `2026-12-05-timeline-visibility-controls`)
- [x] 8 `notification-preferences-ui` (cluster 10, the surface half) (archive `2026-12-05-notification-preferences-ui`)
- [x] 9 Add any later parity change to the index in the same PR that opens it.
  No later parity change was opened against this index; it closes here.
- [x] 10 Tell the register that rows 9.4, 11.9 and 10.10 are covered by
  `saved-views-shared-by-role`, `index-columns-per-scope` and
  `dashboard-layout-per-user`, which were opened from the round 2 analysis.
  The register already says so: market-intelligence branch `gap-register-v3`
  (2026-09-14), `procest/_gaps/gap-register.json`, `covered` entries naming
  all three proposals. All three are archived (`2026-12-05-*`).
- [x] 11 Tell the openregister umbrella that `timeline-visibility-controls` is task 2.2 of `timeline-entry-visibility`, and that `notification-preferences-ui` is the surface over cluster 10's per-user routing.
  Moot: openregister archived `timeline-entry-visibility`
  (`2026-12-05-timeline-entry-visibility`) and
  `notification-routing-per-group-and-scope` (`2026-10-30`), and both
  nextcloud-vue changes are archived, so there is no open umbrella left to
  tell. This file records the link.
