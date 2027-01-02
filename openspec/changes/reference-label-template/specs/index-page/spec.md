## ADDED Requirements

### Requirement: A reference label can be built from several fields

A `filterSelects` source and a `headerFields` entry SHALL accept a `labelTemplate` that is filled from the referenced record, and SHALL use it before `labelField` when it gives text.

#### Scenario: A filter select labels its choices from a template

- **GIVEN** an index page with `filterSelects: [{ field: "employeeId", source: { register, schema: "Employee", labelTemplate: "{firstName} {lastName}" } }]`
- **WHEN** the user opens the select
- **THEN** each choice reads "Wilco Louwerse", not one field and not an id

#### Scenario: A header chip names the record a reference points to

- **GIVEN** a detail page with `headerFields: [{ key: "employeeId", labelTemplate: "{firstName} {lastName}" }]`
- **WHEN** the page is opened
- **THEN** the chip shows the employee's full name
- **AND** a template that gives no text falls back to `labelField`
