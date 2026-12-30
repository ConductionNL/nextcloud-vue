# Tasks

- [x] 1 CnDetailHeaderChips `plain` + `translate`, entry `text`; CnStepProgress `config.text`; CnDetailPage `headerFieldsPlain`
- [x] 2 Manifest schema 2.224.0: `headerFieldsPlain`, `headerFields[].text`, steps `widgetProps.text`
- [x] 3 Jest: tests/components/CnStepProgress.spec.js (plain line, translate, schema), tests/components/CnDetailHeaderChips.spec.js
- [x] 4 Live: dossiq's kvk set declares it on CaseDetail; the KVK case header reads the board's line (dossiq change kvk-case-header-meta-line)
  - 6 Dec 2026 (or-x5, Nextcloud 34.0.6 + PostgreSQL 16.14, OpenRegister main a7e6c7ec, dossiq development 895d89ba locking 2.312.0-dev.23, `occ openregister:example-set:install kvk` after its four packages, 1440 wide): case HR-2026-0412 (CaseDetail) reads, beside the Inschrijving eenmanszaak chip and the Beoordeling pill, one muted 13px line `HR-2026-0412 · stap 4 van 5 · behandelaar Sanne Verhoeven` (`cn-detail-header-chips--plain`), the board's line; the step sentence for screen readers keeps the full facts.
