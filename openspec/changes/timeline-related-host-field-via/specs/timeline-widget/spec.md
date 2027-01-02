## ADDED Requirements

### Requirement: A timeline related entry can match a host field and reach rows through another schema

A `related` entry with `hostField` SHALL list the rows of its `schema` whose `field` holds the host record's
`hostField` value, not its id. An entry with `via: { schema, field, hostField?, linkField? }` SHALL first read the
`via` rows that match the host, then list the rows of `schema` whose `field` holds one of their `linkField` values
(default `id`). An entry with neither SHALL behave as before. A `via` read that fails or finds nothing SHALL add no
rows and leave the rest of the timeline.

#### Scenario: Keyed on a user id

- **GIVEN** a related entry with `hostField: "learnerId"` and a host with `learnerId: "u42"`
- **WHEN** the widget loads
- **THEN** it lists the rows whose `field` holds `u42`

#### Scenario: Through an intermediate schema

- **GIVEN** a related entry with a `via`
- **WHEN** the widget loads
- **THEN** it reads the via rows matching the host, then the rows linked to them

#### Scenario: The via read fails

- **GIVEN** a `via` whose read fails
- **WHEN** the widget loads
- **THEN** that entry adds no rows and the rest of the timeline shows
