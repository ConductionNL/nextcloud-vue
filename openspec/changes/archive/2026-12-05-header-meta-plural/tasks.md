# Tasks: header-meta-plural

- [x] 1.1 Test: one, other, zero and a missing count (`tests/components/CnDetailPageHeaderMetaPlural.spec.js`, red before), and the schema accepts the form and refuses a broken one (`tests/schemas/app-manifest-v2.schema.spec.js`).
- [x] 1.2 `headerMetaForm`, the prop type, the schema.
- [x] 1.3 Live: DqOrganisatie reads "1 lopende zaak" on :8080 (dossiq OrganisationDetail headerMeta).
  - Live 5 Dec 2026 (or-x3): NC 34 + PostgreSQL 16, dossiq development aa1dbfa9 locking nextcloud-vue 2.312.0-dev.19, language nl: an organisation with one open case reads "1 lopende zaak" in its header.
