## ADDED Requirements

### Requirement: A cell condition on the grid's url reads the grid's answer

A gated cell whose `visibleWhen.endpoint` is the url of the grid's own `endpointSource` (a GET without params) SHALL
read the answer of that endpoint-source read, through the shared endpoint-source cache, and SHALL NOT send a GET of
its own. A condition on any other url, or a grid read with params, SHALL read as before.

#### Scenario: Cell conditions reuse the grid's read

- **GIVEN** a stat-grid widget with `visibleWhen.endpoint` X, `content.endpointSource.url` X and gated cells whose `visibleWhen.endpoint` is also X
- **WHEN** the page loads
- **THEN** X is fetched once, and every cell whose condition holds is drawn

#### Scenario: A later evaluation reads the cached answer

- **GIVEN** that widget after its first load
- **WHEN** its cell conditions are evaluated again, because its cells change
- **THEN** the conditions read the grid's cached answer, at most the endpoint-source cache TTL old, and read X again once that TTL has passed
