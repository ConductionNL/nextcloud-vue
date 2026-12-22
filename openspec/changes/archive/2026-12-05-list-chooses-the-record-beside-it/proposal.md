# A list after an index list chooses the record the cards beside it show

## Why

Board zuiddrecht/DqContracts draws a Leveranciers section under the contracts table: a heading with a line under it, then three cards side by side, the supplier list, "Kwalificatie: Aannemer Visser B.V." and "Prestaties: Aannemer Visser B.V.", the qualification and performance of the supplier the list holds first. dossiq already has both cards on the supplier page (`supplier-qualifications`, `supplier-performance`, which read the record through `@objectId`), and the supplier list under the contracts (dossiq tenders-run-on-the-tender-case-type 4.2). What the library could not do was let a list on an index page choose a record for the cards next to it: an `afterList` card has no record, and the cards after the list only stack.

## What changes

- A `record-list` with `content.selects: true` draws each `rows` row without a link as a button that chooses its record. It emits `select` with the chosen row: the first row once the rows are read (kept while it is still listed), the clicked row after a click, null for an empty list. The chosen row is marked (`aria-pressed`, a hover-coloured background); no chevron.
- An `afterList` card with `selectionFrom: "<list card id>"` shows the record that list chose as its own record: the widget gets it as `objectId` / `objectData`, so its `@objectId` / `@object.<field>` tokens read it as on that record's detail page, and `{field}` in its title is filled from it. It is not drawn until the list has chosen one, and draws again when the choice changes.
- CnIndexPage `afterListSection` (manifest `config.afterListSection`): `{ title?, subtitle?, columns? }`. A title draws a heading with the subtitle under it; `columns: 'auto'` sets the cards side by side, at least 300px each.
- Manifest schema 2.222.0: `afterListSection`, and `selectionFrom` on an `afterList` entry.

All opt-in; a page that declares none renders as before.
