## ADDED Requirements

### Requirement: A facts endpoint source polls while a job runs

`endpointSource` SHALL honour `refreshInterval` (seconds) and `stopWhen` (`{ path, op?, value? }`, read against the
whole answer). The widget SHALL read the endpoint again every `refreshInterval` seconds and redraw, SHALL stop for
good once `stopWhen` holds, and SHALL read the endpoint once per round when several widgets on the page poll it.

#### Scenario: A running job's progress

- **GIVEN** a facts widget with `endpointSource` carrying `refreshInterval: 3`
- **WHEN** the page stays open
- **THEN** the widget reads the endpoint every 3 seconds and redraws its fields

#### Scenario: The job finishes

- **GIVEN** an answer that meets `stopWhen`
- **WHEN** the next round is due
- **THEN** the widget does not read the endpoint again

#### Scenario: Two widgets, one endpoint

- **GIVEN** two facts widgets that poll the same endpoint
- **WHEN** a round is due
- **THEN** the endpoint is read once
