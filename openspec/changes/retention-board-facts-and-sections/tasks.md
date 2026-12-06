## 1. Build

- [x] 1.1 dt/dd reset and board section titles (tests/components/CnRetentionWidgetFactsReset.spec.js, 2 red on development)
- [ ] 1.2 Live check DqZaakArchivering
  Seen live 2026-12-06 on NC34+PG16, OpenRegister main 125805e2, dossiq development fdafd835 (nextcloud-vue 2.312.0-dev.23), Zuiddrecht set, compared with the board on design-system main rendered at 1440: not reachable. The board's case "Verlichting fietspad Lindelaan" shows the tabs Overzicht, Bestanden, Contact, Taken, Meer; its case type's tab list leaves out case-archival-panel, and ?tab=case-archival-panel does not open it. Needs a case whose type lists the Archiving tab.
- [x] 1.3 Hold and transfer rows carry a 32px mark (LH on the error tint, ED on the chip ground), rows 12px apart (CnRetentionWidgetFactsReset)
