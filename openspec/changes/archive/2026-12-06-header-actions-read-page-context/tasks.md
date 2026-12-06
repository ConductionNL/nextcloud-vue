# Tasks: header-actions-read-page-context

- [x] 1.1 Test (red first): `tests/utils/visibleWhenPageContext.spec.js`.
- [x] 1.2 The object context carries `context`, and `visibleWhen` reads `@context.*` from it.
- [x] 1.3 Next measurement of DqSociaalDomein ("Overleg plannen" in the header).
  - Live 6 Dec 2026 (NC 34 + PostgreSQL 16, OpenRegister main 432d7f24, dossiq development 895d89ba locking 2.312.0-dev.23; pipelinq lane overflow): on a case of type Melding Jeugdwet (category Jeugdhulp, quickActions plan-case-meeting) the header reads Overleg plannen, Bewerken, Meer; the action's visibleWhen on `@context.caseType.category` is read from the page's context records.
