# Tasks

- [x] 1.1 Prop `segmentFilters` and `segmentFiltersLabel` on CnIndexPage, fed from `pages[].config` by the page renderer
- [x] 1.2 Segmented group in the toolbar row with the search (both looks), theme variables only
- [x] 1.3 Fetch merge order filter, segment, tab, active filters; tab counts within the segment
- [x] 1.4 `_segment` in the route query
- [x] 2.1 Unit tests: no prop renders and fetches as before; pressing an entry refetches with its filter; counts follow
- [x] 2.2 Docs: CnIndexPage.md prop table
- [x] 3.1 dossiq: frankendesk set `segmentFilters` Mijn zaken (`assignee: @me`), Team werkplekken (`assignedGroup: @myTeam`), Alles
  - 5 Dec 2026 (dossiq-3, overflow): on dossiq development 7010dfae: the frankendesk example set's `menu_overlay` saved view `my-caseload` (Cases) sets `segmentFilters` My cases (`assignee: @me`, default), Team workplaces (`assignedGroup: @myTeam`), All, with `segmentFiltersLabel` "Whose cases" (`lib/Settings/example-sets/frankendesk.json` line 28); English sources that dossiq translates to the board's Mijn zaken / Team werkplekken / Alles.
