## ADDED Requirements

### Requirement: Identical condition reads that run at the same time are asked once

When `visibleWhen` conditions that name the same endpoint or source url are evaluated while a GET of that url is still running, the library SHALL share that GET and SHALL NOT send a second one. Once the GET settles, whether it succeeded or was refused, the url SHALL be forgotten, so a later evaluation sends a new GET. A refused shared GET SHALL make every condition that waited on it evaluate to false.

#### Scenario: Three evaluators on one case page
- **GIVEN** a detail page whose grid widget, tab stack and header action each have a condition on `/apps/dossiq/api/case-types/t-1/terms`
- **WHEN** the page evaluates them at the same moment
- **THEN** one GET of that url is sent and every condition reads its answer

#### Scenario: A later evaluation asks again
- **GIVEN** a GET of a condition url that has settled
- **WHEN** the same condition is evaluated again
- **THEN** a new GET is sent
