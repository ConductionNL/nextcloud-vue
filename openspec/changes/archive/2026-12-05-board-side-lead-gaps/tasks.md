# Tasks: board-side-lead-gaps

- [x] 1.1 Test (red first): `tests/css/lookBoardSideLeadGaps.spec.js`.
- [x] 1.2 Board-look CSS.
- [x] 1.3 dossiq: `density: "stacked"` on the organisation's open case and ticket side cards.
  - Done in dossiq development (aa1dbfa9): `src/manifest.json` OrganisationDetail side cards `side-open-case` and `side-open-ticket` carry `"density": "stacked"` (lines 18224 and 18260).
- [x] 1.4 Next measurement of DqOrganisatie after the release.
  - Measured 5 Dec 2026 (or-x3): NC 34 + PostgreSQL 16 (php -S), OpenRegister main, dossiq development aa1dbfa9 locking nextcloud-vue 2.312.0-dev.19 (carries 1.2), board look, 1440 wide, an organisation with a chair as primary party and one open case. Gap from the card title's text to the first line below it: Open cases 10.0px (board Lopende zaken 10.0), no hairline; Main contact name 14.5px (board Hoofdcontact 15.5, spec "about 15px"), name and role on normal line height beside the 40px tile.
