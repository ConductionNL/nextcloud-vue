## 1. Widget

- [x] 1.1 `expected`, `pendingNote`, `legalHold`, `transfer` in CnRetentionWidget (tests: tests/components/CnRetentionWidget.spec.js, 3 red before)
- [x] 1.2 Docs in docs/components/cn-retention-widget.md
- [x] 1.3 dossiq configures the case Archiving card (DqZaakArchivering)
  - Checked 5 Dec (or-07, overflow): dossiq development 44139cde `src/menu-layout.simple.json` CaseDetail `configPatch.widgets.case-archival-panel` sets `expected`, `pendingNote`, `legalHold: true` and `transfer.keepValues` [bewaren, blijvend_bewaren].
