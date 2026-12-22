# The board look can draw the breadcrumb above the header

## Why

The KVK detail boards (kvk/DqCaseSoleProprietorship, kvk/DqCaseAnnualAccounts, kvk/DqCompany) draw the breadcrumb on a line of its own above the header card. The board look always puts it in the header's second row beside the pills (DqZaak), so on those pages the title sits 23-48 px higher than the board (done-thematiq, 4 Dec 2026, thematiq change kvk-detail-header-card).

## What changes

- CnDetailPage takes `breadcrumbPlacement` (manifest `config.breadcrumbPlacement`): `'row2'` (default, unchanged) or `'above'`.
- With `'above'` in the board look, the breadcrumb is drawn above the header with the board's `/` separator, and row 2 keeps the pills, chips and meta line.
- The Nextcloud look is unchanged: it always draws the breadcrumb above.

The transition buttons on the first row (the other half of that report) need nothing new: `headerActionsBelow: false` already puts them there.
