# Tasks: slot-grid

- [x] CnSlotGrid: every page of the source, rows by `rowFields`, columns by `columnField`, user names, add per cell and above the grid, remove after a confirm
- [x] Registered as the content-only `slot-grid` widget type
- [x] Docs page docs/components/cn-slot-grid.md
- [x] Unit tests tests/components/CnSlotGrid.spec.js
- [x] learniq StandbyPlanning moves onto the widget (learniq, after the release)
  - Done 6 Dec 2026 (pipelinq overflow): learniq#3153 (ad064f92) replaces StandbyPlanning and StandbySlotDialog with a dashboard page on `slot-grid`; the teacher picker comes from `widget: "user"` on the standby-slot property (schema 0.2.1), so the unseeded add above the grid gets it too. Verified live (NC 34 + PG 16, learniq dev + this branch on 2.312.0-dev.23, vo example set, vo-teamleider-02): grid Tijd/Maandag-Vrijdag with three time rows and 15 cell buttons; "Invaluur toevoegen op Dinsdag 12:40" opens the create form with 12:40, 13:30 and Dinsdag filled in and Docent as a user search; saving Pieter Jansen POSTs 201 with teacherId vo-docent-01 and the cell lists him; removing asks "Pieter Jansen verwijderen?" and DELETEs 204.
  - 5 Dec 2026 (app lane learniq): no published build up to 2.312.0-dev.22 registers `slot-grid` (its `index.js` missed `sideEffects`); fixed in #2893, so this waits for the first -dev.N after it. StandbyPlanning's add opens its own StandbySlotDialog with a teacher picker; the widget's `cellAction` opens the schema form, so the port needs that form to offer the teacher as a user picker (`fieldOverrides`).
