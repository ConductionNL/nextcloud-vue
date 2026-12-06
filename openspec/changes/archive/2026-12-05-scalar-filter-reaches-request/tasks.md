# Tasks: scalar-filter-reaches-request

- [x] 1.1 Test: one value is sent (`tests/components/CnIndexPageScalarFilterRequest.spec.js`), and a scalar default reaches `fetchCollection` (`tests/components/CnIndexPageDefaultFilters.spec.js`); both red on development.
- [x] 1.2 `facetFilterParams` treats one value as a selection of one.
- [x] 1.3 Live: DqOrganisaties lists only Zuiddrecht organisations on :8080.
  - 5 Dec 2026 (larpinq overflow, same stack, municipality_city Zuiddrecht): as pieter, Organisations opens with the chip "Place: Zuiddrecht" and lists only Zuiddrecht organisations (33 kvkCompany objects, 23 in Zuiddrecht; the API with address.place=Zuiddrecht answers 23, every rendered row reads Zuiddrecht).
