## ADDED Requirements

### Requirement: An index page notice can show only for some readers

`config.notice` SHALL take a `visibleWhen` (reader groups, an endpoint answer, an installed app). The notice SHALL
show only once the condition holds for the reader, and SHALL stay hidden while the answer is pending, when the
request fails, or when the page cannot decide the condition.

#### Scenario: A read-only hint for non-administrators

- **GIVEN** an index page whose `notice` carries a `visibleWhen`
- **WHEN** the reader meets the condition
- **THEN** the notice shows, and it stays away for any other reader

#### Scenario: A condition the page cannot decide

- **GIVEN** a `visibleWhen` whose request fails
- **WHEN** the page renders
- **THEN** the notice is hidden

### Requirement: An index page Add button can show only for some readers

`addVisibleWhen` SHALL hide the Add button until its condition holds, the way a header action's `visibleWhen` does.

#### Scenario: The add button for administrators

- **GIVEN** an index page with `addVisibleWhen`
- **WHEN** the reader does not meet it
- **THEN** the Add button is hidden
