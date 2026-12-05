# Tasks

- [x] 1 CnRecordListWidget `content.selects`: rows as buttons that choose, `select` event, first row chosen once read
- [x] 2 CnIndexPageWidgets `selectionFrom` (the chosen record as objectId/objectData, title filled, hidden until chosen) and the `section` heading and columns; CnIndexPage `afterListSection`
- [x] 3 Manifest schema 2.222.0; docs cn-index-page.md and cn-record-list-widget.md
- [x] 4 Jest: tests/components/CnIndexPageListChooses.spec.js (mutation-checked: dropping the chosen record or always re-choosing the first row reddens it)
- [x] 5 Live: dossiq's Contracts page declares the section (tenders-run-on-the-tender-case-type 4.2, board DqContracts)
  - dossiq#8071, 4 Dec 2026: NC 34 + PostgreSQL 16, OpenRegister main, dossiq on this library at 219059f3, nl, 1440px: heading Leveranciers with its line, the list and both cards side by side (x 301/675/1049), the first supplier chosen on load, a click on another supplier switches both cards, 0 page errors.
