# Tasks: template-cell-is-text

- [x] 1.1 Test: a template cell over a date-time key shows the filled line, today's and an older moment (`tests/components/CnDataTableTemplateCellIsText.spec.js`, red on development: "2001-10-20T14:05:00.000Z").
- [x] 1.2 `columnProperty()` answers `{ type: 'string' }` for a template column.
- [x] 1.3 Live: the "When" column of PqContactmomenten reads "vandaag, 09:42" on :8080. — 5 Dec 2026, Nextcloud 34 + PostgreSQL 16.15, OpenRegister main aa547996, pipelinq development 21c57c0b (nextcloud-vue 2.312.0-dev.7), demo seed plus one phone contact moment at 20:17 UTC, Dutch admin, simple structure profile: Contactmomenten (Vandaag) row "E2E telefoontje vandaag" reads Wanneer "vandaag, 20:17", not "—"; 0 page errors.
