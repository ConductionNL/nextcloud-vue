# Tasks

- [x] 1.1 CnObjectListWidget keeps `countFrom` on a column and counts the shown rows in one batch (`rowCountColumns`, `loadRowCounts`); `tests/components/CnObjectListWidgetRowCounts.spec.js`
- [x] 1.2 `docs/components/cn-object-list-widget.md` names `countFrom`
- [x] 2.1 dossiq's role types table gets its 'In gebruik' column (dossiq, after the next -dev release)
  - Found shipped on dossiq development (7 Dec 2026, helper-learniq-3): `case-type-roles` in `src/menu-layout.simple.json` has an `inUse` column with `countFrom: {register: dossiq, schema: role, filter: {roleType: "@row.id"}}`. Live on NC 34.0.6 + PostgreSQL 16, OpenRegister main, dossiq development (2.312.0-dev.66): the Statuses tab's Role types table reads Behandelaar `3` (three case roles) and Externe adviseur `None`.
