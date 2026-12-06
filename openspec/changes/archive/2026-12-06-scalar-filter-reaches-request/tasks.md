# Tasks: scalar-filter-reaches-request

- [x] 1.1 Test: one value is sent (`tests/components/CnIndexPageScalarFilterRequest.spec.js`), and a scalar default reaches `fetchCollection` (`tests/components/CnIndexPageDefaultFilters.spec.js`); both red on development.
- [x] 1.2 `facetFilterParams` treats one value as a selection of one.
- [x] 1.3 Live: DqOrganisaties lists only Zuiddrecht organisations on :8080.
  - 6 Dec 2026 (or-x3, live NC 34 + PG 16, dossiq development on 2.312.0-dev.23, voorbeeldzaken set): the zuiddrecht set refuses on a stack without opencatalogi, so this ran with `municipality_city` = Leiden on the 8 seeded organisations. Before setting the city, there was no chip and the list showed 8 rows (Zuidland, Sterksel, Denekamp, Spanje, Leiden, ...). With the city set, the chip "Plaats: Leiden" shows and only the Leiden organisation is listed (1 of 8). The scalar default now reaches the request.
