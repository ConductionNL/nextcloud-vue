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

#### Scenario: Without an endpoint an action form refuses to submit
- **Given** a `type: "form"` page with `"mode": "action"` and no `submitEndpoint`
- **When** the user submits
- **Then** the page raises an error and writes no record

### Requirement: The result panel is declared in the manifest
`config.result` MUST be an object whose `type` is one of `fields`, `table` or `download`. A `fields` panel lists the declared `fields` read from the answer, a `table` panel shows the array at `path` with the declared `columns`, and a `download` panel links the address at `urlKey` (default `url`). `path` is a dot-path into the answer; without it the whole answer is used.

#### Scenario: An unknown result type is refused
- **Given** a form page with `"mode": "action"` and `"result": { "type": "chart" }`
- **When** the manifest is validated
- **Then** the manifest is invalid and the error names `config/result/type`

#### Scenario: A table panel shows the rows at the path
- **Given** a result panel `{ "type": "table", "path": "findings", "columns": ["row", "message"] }`
- **When** the endpoint answers `{ "findings": [{ "row": 3, "message": "Missing name" }] }`
- **Then** the panel shows one row with the values 3 and "Missing name"
