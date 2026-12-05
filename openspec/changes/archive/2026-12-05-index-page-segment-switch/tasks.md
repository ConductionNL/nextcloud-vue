# Tasks

- [x] 1.1 Prop `segmentFilters` and `segmentFiltersLabel` on CnIndexPage, fed from `pages[].config` by the page renderer
- [x] 1.2 Segmented group in the toolbar row with the search (both looks), theme variables only
- [x] 1.3 Fetch merge order filter, segment, tab, active filters; tab counts within the segment
- [x] 1.4 `_segment` in the route query
- [x] 2.1 Unit tests: no prop renders and fetches as before; pressing an entry refetches with its filter; counts follow
- [x] 2.2 Docs: CnIndexPage.md prop table
- [x] 3.1 dossiq: frankendesk set `segmentFilters` Mijn zaken (`assignee: @me`), Team werkplekken (`assignedGroup: @myTeam`), Alles
  - found shipped (or-12, 5 Dec): dossiq development `lib/Settings/example-sets/frankendesk.json`, saved view `my-caseload`: `segmentFilters` My cases (`assignee: @me`, default), Team workplaces (`assignedGroup: @myTeam`), All, `segmentFiltersLabel` "Whose cases" (English sources Dossiq translates)
