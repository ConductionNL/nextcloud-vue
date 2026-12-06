# Tasks: board-r30-facts-gap-person-tile

- [x] 1.1 Tests: `lookBoardCardTitleGapVariants` (expectation now 14px), `lookBoardSidePersonRows` (tint).
- [x] 1.2 CSS, probed headless (padding 11.75 → 14).
- [x] 1.3 Next measurement of DqContact, DqOrganisatie and DqSociaalDomein.
  - Measured 6 Dec 2026 (NC 34 + PostgreSQL 16, OpenRegister main 432d7f24, dossiq development 895d89ba locking 2.312.0-dev.23; pipelinq lane overflow): DqContact "Contact" and DqOrganisatie "Organisatie" content padding 14px, first label 14px under the title: holds. DqSociaalDomein "Wie" on a Melding Jeugdwet case with two people involved: 28px initials circles (SV, PJ) on the light primary tint rgb(229, 239, 245), ink rgb(0, 41, 63): holds.
  - Seen live 2026-12-06 on NC34+PG16, OpenRegister main 125805e2, dossiq development fdafd835 (nextcloud-vue 2.312.0-dev.23), Zuiddrecht set, compared with the board on design-system main rendered at 1440: DqContact "Contact" and DqOrganisatie "Organisatie" start their first label 14px under the title, as both boards. Open: DqSociaalDomein "Wie" reads "Nog niemand betrokken" on the seeded case, so the person tiles could not be seen.
