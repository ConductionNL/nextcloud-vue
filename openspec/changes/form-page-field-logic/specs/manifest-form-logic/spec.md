## ADDED Requirements

### Requirement: A consent field gates the submit

A form field with `gate: true` MUST hold the submit while the field is visible and its value is not `true`. The submit button MUST be disabled and carry the field's `gateMessage`, else its label, as its reason. A gate hidden by its `visibleWhen` MUST hold nothing, and pressing Enter on a held form MUST NOT submit.

#### Scenario: An unticked consent field disables submit
- **GIVEN** a form page with a boolean field `consent` marked `gate: true`
- **WHEN** the field is not ticked
- **THEN** the submit button is disabled and its title is the field's label
- **AND** submitting the form by Enter sends nothing

#### Scenario: Ticking the consent field releases the submit
- **GIVEN** the same form
- **WHEN** the user ticks `consent`
- **THEN** the submit button is enabled and the payload carries `consent: true`

#### Scenario: A hidden gate holds nothing
- **GIVEN** a gate field whose `visibleWhen` does not hold
- **WHEN** the form renders
- **THEN** the submit button is enabled

### Requirement: A field starts from a value computed by an endpoint

A form field with `defaultFrom` naming an endpoint MUST start with the value that endpoint returns when the form opens, unless the form already holds a value for that field. A failed request MUST leave the field empty.

#### Scenario: The computed default fills an empty field
- **GIVEN** a field with `defaultFrom: "/api/next-number"` and no initial value
- **WHEN** the form opens
- **THEN** the field holds the value the endpoint returned

### Requirement: A conflict on submit can be overridden

A form page with `onConflict: "confirm-override"` MUST, when the submit answers 409, show the conflict message and offer to resend. Resending MUST send the same payload with the override flag set.

#### Scenario: The user resends after a conflict
- **GIVEN** a form page with `onConflict: "confirm-override"` whose endpoint answers 409 with a message
- **WHEN** the user submits
- **THEN** the message is shown with a resend button
- **AND** pressing it sends the payload again with the override flag
