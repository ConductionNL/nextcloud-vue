# Tasks: board-r30-facts-gap-person-tile

- [x] 1.1 Tests: `lookBoardCardTitleGapVariants` (expectation now 14px), `lookBoardSidePersonRows` (tint).
- [x] 1.2 CSS, probed headless (padding 11.75 → 14).
- [ ] 1.3 Next measurement of DqContact, DqOrganisatie and DqSociaalDomein.
  - Measured 6 Dec 2026 (NC 34 + PostgreSQL 16, OpenRegister main 432d7f24, dossiq development 895d89ba locking 2.312.0-dev.23; pipelinq lane overflow): DqContact "Contact" and DqOrganisatie "Organisatie" content padding 14px, first label 14px under the title: holds. DqSociaalDomein "Wie" not measured (no social-domain case on this stack); left open for that half.
