## ADDED Requirements

### Requirement: An endpoint source may wait for a search value

The `endpoint` index source MAY take `requiresInput: true`. With it, the source
SHALL NOT send a request while neither the value at its `searchParam` nor any
of its `searchFields` parameters holds a non-blank value; it SHALL then show no
rows and its count SHALL be unknown. `requiresInput` SHALL NOT be sent as a
query parameter. Without it, the source requests as before.

#### Scenario: An empty search is not sent
@e2e exclude covered by tests/components/endpointSourceRequiresInput.spec.js
- GIVEN an endpoint source with `searchParam: "query"`, a `type` search field and `requiresInput: true`
- WHEN the page loads with no search value and no filter
- THEN no request is sent and the list is empty

#### Scenario: A value starts the search
@e2e exclude covered by tests/components/endpointSourceRequiresInput.spec.js
- GIVEN the same source
- WHEN the reader types "Jansen", or chooses a type
- THEN the source requests the endpoint with that value and shows its rows
