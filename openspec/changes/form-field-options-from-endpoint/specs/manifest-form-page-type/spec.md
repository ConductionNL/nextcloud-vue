## ADDED Requirements

### Requirement: A form page's choice field can read its options from an app endpoint

An `enum` field of a `type:"form"` page with `optionsEndpoint` MUST list one option per entry of the list at `optionsPath` in that endpoint's answer, labelled by the entry's `optionLabel` key and submitting its `optionValue` key. A failed or empty answer MUST leave the field without options and say so under it, and the form MUST still render.

#### Scenario: Options come from an app endpoint
- GIVEN a form page field `{ "type": "enum", "optionsEndpoint": "/apps/hermiq/api/guardrail-policies/organisations", "optionsPath": "organisations", "optionValue": "id", "optionLabel": "label" }`
- WHEN the page opens
- THEN the field lists one option per entry the endpoint answers, showing its label and submitting its value

#### Scenario: The endpoint answers nothing usable
- GIVEN the endpoint fails or answers an empty list
- WHEN the page opens
- THEN the field shows no options and says that there is nothing to choose
- AND the form still renders

#### Scenario: The validator checks the keys
- GIVEN a manifest whose field has an `optionsEndpoint` that is not an `/apps/` path
- WHEN `validateManifest` runs
- THEN it reports an error for that field
