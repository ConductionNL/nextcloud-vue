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

### Requirement: A form field can pick a Nextcloud user or group

A form page field of `type: "user"` or `type: "group"` SHALL render a searchable picker that searches Nextcloud users or groups as the person types and holds the picked id, or a list of ids when the field says `multiple: true`.

#### Scenario: A user field holds the picked user's id
- **GIVEN** a form field of type `user`
- **WHEN** the person picks a user
- **THEN** the field's value is that user's id, not the display name

#### Scenario: A multiple group field holds a list of ids
- **GIVEN** a form field of type `group` with `multiple: true`
- **WHEN** the person picks two groups
- **THEN** the field's value is the list of both group ids
