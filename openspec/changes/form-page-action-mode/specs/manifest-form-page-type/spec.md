## ADDED Requirements

### Requirement: An action form shows the endpoint's answer
A `type: "form"` page with `mode: "action"` MUST post its values to `submitEndpoint`, MUST NOT write a record through the object API, and MUST show the answer in the result panel declared in `config.result` (fields, a table or a download link).

#### Scenario: The answer is shown after submit
- **Given** a `type: "form"` page with `"mode": "action"`, `submitEndpoint` and fields
- **When** the user submits
- **Then** the values are POSTed, nothing is written to OpenRegister by the page, and the answer is shown in the declared result panel

#### Scenario: Field errors stay on their fields
- **Given** the endpoint answers 400 or 422 with field findings
- **When** the submit returns
- **Then** the form stays open with the messages on their fields
