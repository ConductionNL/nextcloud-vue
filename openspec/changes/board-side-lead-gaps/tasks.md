# Tasks: board-side-lead-gaps

- [x] 1.1 Test (red first): `tests/css/lookBoardSideLeadGaps.spec.js`.
- [x] 1.2 Board-look CSS.
- [x] 1.3 dossiq: `density: "stacked"` on the organisation's open case and ticket side cards.
  - 5 Dec 2026 (dossiq-3, overflow): already on dossiq development 7010dfae. OrganisationDetail (the `cn:organisation-detail` instance) sets `presentation: "rows"` + `density: "stacked"` on `side-open-case` and `side-open-ticket` in its side column, `src/manifest.json` lines 18204 and 18243, so `CnRecordListWidget` draws `cn-record-list--stacked` there and the 1.2 rules apply.
- [ ] 1.4 Next measurement of DqOrganisatie after the release.
