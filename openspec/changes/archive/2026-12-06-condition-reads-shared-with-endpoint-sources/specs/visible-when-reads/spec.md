# visible-when-reads Delta

**Status**: proposed
**Scope**: nextcloud-vue
**OpenSpec changes**:

- [condition-reads-shared-with-endpoint-sources](../../)

## ADDED Requirements

### Requirement: A condition read serves the same endpoint-source read

When a `visibleWhen` endpoint condition reads a url and it answers, an `endpointSource` GET of that same url without
params SHALL be served from that answer within the endpoint-source cache lifetime, unless the endpoint-source cache
already holds or is running that read. A failed condition read SHALL NOT be remembered.

#### Scenario: a gated filter listing its options from its condition's url
- **GIVEN** a widget with `visibleWhen: { endpoint: "/apps/x/api/team", field: "scopes", op: "notEmpty" }` and `endpointSource: { url: "/apps/x/api/team", responsePath: "scopes" }`
- **WHEN** the page evaluates the condition and the widget mounts
- **THEN** `/apps/x/api/team` SHALL be requested once
- @e2e exclude {request count; covered by tests/utils/visibleWhenServesEndpointSource.spec.js}
