# Tasks: slot-grid

- [x] CnSlotGrid: every page of the source, rows by `rowFields`, columns by `columnField`, user names, add per cell and above the grid, remove after a confirm
- [x] Registered as the content-only `slot-grid` widget type
- [x] Docs page docs/components/cn-slot-grid.md
- [x] Unit tests tests/components/CnSlotGrid.spec.js
- [ ] learniq StandbyPlanning moves onto the widget (learniq, after the release)
  - 5 Dec 2026 (app lane learniq): no published build up to 2.312.0-dev.22 registers `slot-grid` (its `index.js` missed `sideEffects`); fixed in #2893, so this waits for the first -dev.N after it. StandbyPlanning's add opens its own StandbySlotDialog with a teacher picker; the widget's `cellAction` opens the schema form, so the port needs that form to offer the teacher as a user picker (`fieldOverrides`).
