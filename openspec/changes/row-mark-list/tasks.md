# Tasks: row-mark-list

- [x] CnRowMarkList with load, controls, marks, keys, details, badges, notices, counts and one save
- [x] Registered as the content-only `row-mark-list` widget type
- [x] Docs page docs/components/cn-row-mark-list.md
- [x] Unit tests tests/components/CnRowMarkList.spec.js
- [ ] learniq RollCallView moves onto the widget (learniq, after the release)
  - 5 Dec 2026 (app lane learniq): built as learniq#3147 (RollCall page on `row-mark-list`, RollCallView removed), verified live against a local pack. It found that no published build registered the type (the widget's `index.js` missed `sideEffects`, so its `dashboardRegistration.js` was tree-shaken; the same for `slot-grid` and `handoff`): fixed in #2893. learniq#3147 merges once a -dev.N after #2893 is published and learniq bumps to it.
