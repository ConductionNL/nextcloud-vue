# Tasks: reference-specs-read-named-fields

### Task 1: A reference look-up builds only the fields it reads
- **spec_ref**: `openspec/changes/reference-specs-read-named-fields/specs/index-page/spec.md#requirement-a-reference-look-up-builds-only-the-fields-it-reads`
- **files**: `src/components/CnIndexPage/CnIndexPage.vue`
- [x] Implement: `fieldsNamed(schema, keys)`; `refLabelSpecs`, `refLookSpecs` and `activeFilterRefSpecs` use it
- [x] Test: `tests/components/CnIndexPageRefSpecsNamedFields.spec.js` (same specs, only the named keys built)
- [x] Measure: dossiq Cases warm loads, sandbox reference stack, before/after in the PR
