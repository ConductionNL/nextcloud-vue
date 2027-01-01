## ADDED Requirements

### Requirement: A page can redirect by a value from initial state
A page carrying `redirectByState` SHALL replace its route with the route of the page its initial-state value maps to, SHALL fall back to `default` for an unmapped value, and SHALL render as usual when neither applies. The validator SHALL report a named page that does not exist.

#### Scenario: A mapped value opens the mapped page
- **GIVEN** a page with `redirectByState` mapping `teacher` to `teaching-dashboard`
- **WHEN** the reader's initial-state value is `teacher` and they open the page's route
- **THEN** the router replaces the route with the route of `teaching-dashboard`
@e2e exclude covered by tests/utils/buildManifestRoutes.redirectByState.spec.js (jest): the guard returns the mapped page as a replacing location.

#### Scenario: An unmapped value without a default shows the not-found state
- **GIVEN** a page with `redirectByState` and no `default`
- **WHEN** the initial-state value has no mapping
- **THEN** the navigation stands and the page renders as usual, not as a blank page
@e2e exclude covered by tests/utils/buildManifestRoutes.redirectByState.spec.js (jest): the guard lets the navigation stand.

#### Scenario: A redirect to a missing page is reported
- **GIVEN** a manifest whose `redirectByState` names a page id that does not exist
- **WHEN** the manifest is validated
- **THEN** the validator reports it
@e2e exclude covered by tests/utils/validateManifest.redirectByState.spec.js (jest).
