## ADDED Requirements

### Requirement: Report widgets share one aggregate endpoint
A dashboard or reports page MUST let its KPI grid, stats block, table, chart, heatmap matrix and progress widgets declare one `endpointSource` with a per-widget `responsePath`, and MUST send one request for all of them.

#### Scenario: One request serves every widget
- **GIVEN** a `type: "dashboard"` page whose KPI grid, stats block, table, chart, heatmap matrix and progress widgets declare the same `endpointSource` with different `responsePath`s
- **WHEN** the page loads
- **THEN** one request is sent and each widget renders its part of the answer

#### Scenario: A scope control refetches once
- **GIVEN** the page declares a scope control (`select`, `segmented` or date range) whose value is `@workspace.<key>`
- **WHEN** the user changes it
- **THEN** the shared request is sent again with the new value and every widget updates

#### Scenario: Tabs reuse loaded data
- **GIVEN** a page with a `tabs` layout over the same source
- **WHEN** the user switches tabs
- **THEN** no extra request is sent for data already loaded

#### Scenario: Polling stops on a condition
- **GIVEN** an endpoint widget with `refreshInterval` and a `stopWhen` condition on a detail page
- **WHEN** the condition becomes true
- **THEN** polling stops

#### Scenario: A failed source shows one error state
- **GIVEN** the endpoint fails
- **WHEN** the page loads
- **THEN** each widget shows the shared error state instead of empty data
