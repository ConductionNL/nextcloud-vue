# Tasks

- [x] 1 CnDetailPage `tabsInHeader` + `cnDetailHeaderTabs` channel + header strip (keyboard: arrows, Home, End) + CSS
- [x] 2 CnTabsWidget publishes its strip and hides its own while the header draws it
- [x] 3 Manifest schema 2.226.0: `tabsInHeader`
- [x] 4 Jest: tests/components/CnDetailPageTabsInHeader.spec.js (strip + counts, click, keys, off, first widget wins, unmount, schema)
- [x] 5 Live: dossiq's kvk set declares it on OrganisationDetail (kvk/DqCompany)
  - 6 Dec 2026 (or-x5, Nextcloud 34.0.6 + PostgreSQL 16.14, dossiq development 895d89ba locking 2.312.0-dev.23, kvk example set, 1440 wide): Bakkerij De Gouden Korst (OrganisationDetail) draws `cn-detail-page__header-tablist` at the foot of its header card with the counts (Overview, Establishments 2, Officers 1, Beneficial owners 0, Cases 1, Contact moments 0, Contact persons 0, Files, Record history); the tabs widget's own `cn-tabs__nav` is hidden. From the open tab ArrowRight opens and focuses Establishments, End opens Record history.
