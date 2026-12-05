# index-page (delta)

## ADDED Requirements

### Requirement: An index page can filter on a field with a select before the search

An index page MAY declare `filterSelects`. Each entry MUST draw one select reading "<label>: <All>" before the search
field, after the segment switch. Choosing a value MUST set the page filter on the entry's field; choosing All MUST
take it off. The options MUST be the declared ones, else the field's schema enum, else the records the field
references by their label field. Without `filterSelects` the page MUST draw no select and fetch no options.

#### Scenario: Inês narrows her cases to one case type

- GIVEN the case list declares `filterSelects: [{ field: "caseType", label: "Case type" }]` and `caseType` references
  the case type schema
- WHEN Inês opens the list
- THEN a select reads "Case type: All" with the case types by title
- WHEN she picks Onboarding
- THEN the list fetches with `caseType` set to that case type's id

#### Scenario: All takes the filter off

- GIVEN a filter select with a value chosen
- WHEN the reader picks All
- THEN the list fetches without a filter on that field

#### Scenario: A page without filter selects is unchanged

- GIVEN a page without `filterSelects`
- THEN no select is drawn and no options are fetched
