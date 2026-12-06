# Tasks: row-mark-list

- [x] CnRowMarkList with load, controls, marks, keys, details, badges, notices, counts and one save
- [x] Registered as the content-only `row-mark-list` widget type
- [x] Docs page docs/components/cn-row-mark-list.md
- [x] Unit tests tests/components/CnRowMarkList.spec.js
- [x] learniq RollCallView moves onto the widget (learniq, after the release)
  - Verified live 6 Dec 2026 (pipelinq overflow): learniq#3147 is merged; on NC 34 + PostgreSQL 16, OpenRegister main, learniq development e6161c3 on nextcloud-vue 2.312.0-dev.23 with the vo example set, vo-docent-01 opens /attendance/roll-call: "Presentielijst · 3HV-B", 27 pupils present by default, the key line (P/L/T/O), one tap on Te laat makes the counts "26 aanwezig, 1 te laat, 0 geoorloofd afwezig, 0 ongeoorloofd afwezig", and "De presentielijst opslaan" sends one POST /api/attendance/roll-call (200) with cohortId, date and all 27 marks.
  - 5 Dec 2026 (app lane learniq): built as learniq#3147 (RollCall page on `row-mark-list`, RollCallView removed), verified live against a local pack. It found that no published build registered the type (the widget's `index.js` missed `sideEffects`, so its `dashboardRegistration.js` was tree-shaken; the same for `slot-grid` and `handoff`): fixed in #2893. learniq#3147 merges once a -dev.N after #2893 is published and learniq bumps to it.
