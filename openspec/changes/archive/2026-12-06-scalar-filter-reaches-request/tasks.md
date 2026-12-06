# Tasks: scalar-filter-reaches-request

- [x] 1.1 Test: one value is sent (`tests/components/CnIndexPageScalarFilterRequest.spec.js`), and a scalar default reaches `fetchCollection` (`tests/components/CnIndexPageDefaultFilters.spec.js`); both red on development.
- [x] 1.2 `facetFilterParams` treats one value as a selection of one.
- [x] 1.3 Live: DqOrganisaties lists only Zuiddrecht organisations on :8080.
  - Live 6 Dec 2026 (NC 34 + PostgreSQL 16, OpenRegister main 432d7f24, dossiq development 895d89ba locking 2.312.0-dev.23, demo seed; pipelinq lane overflow, dossiq `municipality_city` = Zuiddrecht, three organisations: two in Zuiddrecht, one in Noordhaven): DqOrganisaties asks `objects/dossiq/kvkCompany?...&address.place=Zuiddrecht` and lists Bakkerij De Molen and Fietsenmaker Van Dijk only.
