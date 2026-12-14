# Tasks

- [x] 1.1 `followedRow` takes `when` as one condition or a list (any of); `tests/utils/widgetSelection.spec.js`
- [x] 1.2 `docs/components/cn-following-widget-host.md` names the list form
- [x] 2.1 dossiq's choice-list side card follows a field with `enumValues` or a `conceptScheme` (dossiq, after the next -dev release)
  - Done in ConductionNL/dossiq#8880 (b45e30a9, 7 Dec 2026, helper-learniq-3): `side-case-type-choice-list` in `src/menu-layout.simple.json` follows with `when: [enumValues notEmpty, conceptScheme notEmpty]` (locked 2.312.0-dev.66). Live on NC 34.0.6 + PostgreSQL 16, OpenRegister main: a field bound only to a concept scheme gets "Pick list: Soort bouwwerk", a plain text field is skipped; `caseTypeBoards.spec.js` runs `followedRow` over both (red on the old layout).
