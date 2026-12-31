## ADDED Requirements

### Requirement: An endpoint source fills the path tokens of its url
The `endpoint` index source SHALL replace each `{name}` token in its `url` with the encoded value of the config key
`name`, and SHALL NOT send that key as a query parameter. While a token has no value it SHALL request nothing and show
an empty list that is neither refused nor failed. `CnIndexPage` SHALL supply its `register` and `schema` props for the
tokens the url names, and SHALL reload from the first page when they change.

#### Scenario: A register and schema are chosen
- GIVEN an index page over the endpoint `/apps/openregister/api/objects/duplicates/{register}/{schema}`
- WHEN the page has register `woo` and schema `besluit`
- THEN it requests `/apps/openregister/api/objects/duplicates/woo/besluit`, without `register` or `schema` in the query

#### Scenario: No register is chosen yet
- GIVEN the same page without a register
- WHEN it loads
- THEN nothing is requested and the list is empty, without a refusal or an error

#### Scenario: An endpoint without tokens
- GIVEN an index page over `/apps/dossiq/api/postvak`
- WHEN it loads
- THEN the url is requested as written, as before
