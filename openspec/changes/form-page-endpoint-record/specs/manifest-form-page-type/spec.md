## ADDED Requirements

### Requirement: A form page can read the record it edits from an app endpoint and save it back there

A `type:"form"` page with `config.loadEndpoint` MUST read the record it edits from
that app endpoint, open its fields with the record found at `config.recordPath`,
and save the values back: PUT to `config.submitEndpoint` with `{id}` filled from the
record when the record has an id, else POST to `config.createEndpoint` (or
`submitEndpoint` without its `/{id}`).

#### Scenario: The fields open with the loaded record
- GIVEN a form page with `loadEndpoint` and `recordPath`
- WHEN it opens
- THEN it GETs the endpoint, shows a loading state until the answer arrives, and fills its fields from the record at `recordPath`

#### Scenario: A loaded record is saved to its id
- GIVEN the loaded record has an id
- WHEN the user submits
- THEN the page PUTs the values to `submitEndpoint` with `{id}` filled from that record

#### Scenario: Without a record the page creates one
- GIVEN the endpoint answered no record
- WHEN the user submits
- THEN the page POSTs the values to `createEndpoint`, or to `submitEndpoint` without `{id}`, and edits the returned record from then on

#### Scenario: A refused load shows why and no form
- GIVEN the load is refused (403)
- WHEN the page opens
- THEN it shows the endpoint's message, or the declared `refusedText`, and no form

#### Scenario: A loadEndpoint without a destination is refused
- GIVEN a form page manifest with `loadEndpoint` and no `submitEndpoint`
- WHEN the manifest is validated
- THEN validation fails naming `loadEndpoint`
