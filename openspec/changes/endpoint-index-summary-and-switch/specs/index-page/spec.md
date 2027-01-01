## ADDED Requirements

### Requirement: An endpoint index shows a summary of its answer

An index page with `entitySource: "endpoint"` MAY declare `sourceConfig.summary`, a list of `{ label, path }`. The page SHALL read each entry's value at its dot-path in the same answer the rows came from, without a second request, and SHALL show the entries above the list in declared order: the label through the app's translate, a boolean as Yes or No. An entry whose path holds nothing, an object or a list SHALL be left out. A refused load SHALL show no summary. The declaration SHALL NOT be sent as a query parameter.

#### Scenario: The verdict and counts show above the list

- **GIVEN** an index page with `entitySource: "endpoint"` whose answer carries fields next to the rows (a verdict, counts per zone, a boolean flag), and a `summary` naming them
- **WHEN** the page loads
- **THEN** a summary block above the list shows those fields from the same answer, and only one request was made
- @e2e exclude library component without an app page of its own; covered by Jest (CnIndexPageEndpointStates.spec.js, indexSourcesEndpointSummary.spec.js)

### Requirement: An endpoint index saves a flag with a switch

An endpoint index page MAY declare a switch bound to a boolean field of its answer, with a PUT url and an `{ enabled }` body. When the endpoint refuses the change with 409 and a `blocking` list, the switch SHALL stay in its old state and the page SHALL show the refusal text with the blocking entries named.

#### Scenario: A refused flag stays and names what blocks it

- **GIVEN** a declared switch bound to a boolean field of that answer with a PUT url and a `{ enabled }` body
- **WHEN** the reader flips it and the endpoint answers 409 with a `blocking` list
- **THEN** the switch stays in its old state and the refusal text, with the blocking entries named, is shown on the page
- @e2e exclude library component without an app page of its own; covered by Jest (CnIndexPageEndpointStates.spec.js, indexSourcesEndpointFlagSwitch.spec.js)

### Requirement: A row modal that saved reloads the list

A row action that opens a registered modal with the row as props SHALL reload the list when the modal reports it saved. The modal's registry entry names the event that reports it with `refreshOn`; on that event the app root SHALL fire `cn:page:refresh` and close the modal. An entry without `refreshOn` SHALL behave as before.

#### Scenario: The list reloads after the modal saved

- **GIVEN** a row action that opens a registered modal with the row as props
- **WHEN** the modal reports it saved
- **THEN** the list reloads
- @e2e exclude library component without an app page of its own; covered by Jest (CnAppRoot.registry.spec.js; the index page reloads on cn:page:refresh as before)
