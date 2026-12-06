# Tasks

- [x] 1 CnDetailPage `headerFacts` + CSS; fillTemplate `postcode` format
- [x] 2 Manifest schema 2.225.0: `headerFacts`
- [x] 3 Jest: tests/components/CnDetailPageBoardHeader.spec.js (facts in order, left out, postcode, schema)
- [x] 4 Live: dossiq's kvk set declares it on OrganisationDetail (kvk/DqCompany)
  - 6 Dec 2026 (or-x5, Nextcloud 34.0.6 + PostgreSQL 16.14, OpenRegister main a7e6c7ec, dossiq development 895d89ba locking 2.312.0-dev.23, `occ openregister:example-set:install kvk` after its four packages, 1440 wide): Bakkerij De Gouden Korst (OrganisationDetail) draws `cn-detail-page__header-facts` under its name: KVK-nummer 90412736, Hoofdvestiging 990000412701, Bezoekadres Broodmarkt 12, 3811 KX Amersfoort. Labels weight 400, values 700; the postcode reads with its space.
