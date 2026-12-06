# object-store Delta

**Status**: proposed
**Scope**: nextcloud-vue
**OpenSpec changes**:

- [object-types-register-in-place](../../)

## ADDED Requirements

### Requirement: Registering an object type adds its keys in place

`registerObjectType(slug, ...)` SHALL add the type's entry to each of the store's per-type maps without replacing the
maps, so registering N types costs work linear in N. The type's initial state SHALL be the same as before (empty
collection and objects, not loading, no error, page 1 of 1 with limit 20, no search term, schema/register null, empty
facets and lenses), re-registering a type SHALL start its state again, and anything reading the maps SHALL update.

#### Scenario: an app registers seventy types at boot
- **GIVEN** a store with one registered type
- **WHEN** seventy more types are registered
- **THEN** every map SHALL be the same object as before, holding 71 keys
- @e2e exclude {store internals; covered by tests/store/useObjectStoreRegisterInPlace.spec.js}
