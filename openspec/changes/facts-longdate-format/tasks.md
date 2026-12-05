# Tasks: facts-longdate-format

- [x] 1.1 Test (red first): `tests/components/CnFactsWidgetLongDate.spec.js`.
- [x] 1.2 `longdate` in the facts format switch.
- [x] 1.3 dossiq: Historie and Identity dates `longdate`.
  - 5 Dec 2026 (dossiq-3, overflow): on dossiq development 7010dfae: ContactDetail `side-identity` subtitle `startTime` and `side-history` `@self.updated` use `format: "longdate"` (`src/manifest.json` lines 17207, 17301); OrganisationDetail's `side-history` does the same.
