# Tasks: record-list-header-href-params

- [x] 1.1 Test: the href is filled, encoded and made a Nextcloud URL; no link without the value; a plain href unchanged (`tests/components/CnRecordListWidgetHeaderHref.spec.js`, red on development).
- [x] 1.2 `filledHref`.
- [x] 1.3 Live: DqContact "Alle 2 tickets bekijken" opens pipelinq on the party's tickets (dossiq Tickets card).
  Checked 6 Dec 2026 (pipelinq lane, overflow) on NC 34 + PostgreSQL 16, OpenRegister main 34796e99, dossiq development 1b18590a, pipelinq development 6c77a036, kvk packages + `openregister:example-set:install kvk` (dossiq and pipelinq fragments), dossiq built on nextcloud-vue 2.312.0-dev.23 (its lock): dossiq ContactDetail of Fenna Roelofs, Tickets card, "View all 1 tickets" links to `/apps/pipelinq/tickets/party/6b766b00-0000-4000-8001-000000000001` (her masterEntityRef); followed, pipelinq opens Requests on "1 of 1 tickets" with the filter "Client: Fenna Roelofs" (KC-2026-2201). The board's wording is dossiq's label, not this change.
