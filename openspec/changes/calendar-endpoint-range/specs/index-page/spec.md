## ADDED Requirements

### Requirement: An endpoint calendar is read by its visible range

An index page in calendar mode whose rows come from an app endpoint (`collectionUrl`) MUST read that endpoint with `start` and `end` query parameters for the visible range, as ISO dates, and MUST read it again when the user moves to another range. An object source keeps the `[gte]` and `[lte]` conditions on `dateField` and `endDateField`.

#### Scenario: Moving to the next month reads the endpoint again

- GIVEN an index page with `"view": "calendar"`, a `collectionUrl`, `calendar.dateField` and `calendar.endDateField`
- WHEN the user moves to the next month
- THEN the endpoint is read again with the new month's `start` and `end`
- AND the events of the answer render on the month

### Requirement: The calendar can show a week as a time grid

An index page whose calendar config names `"view": "week"` MUST render the visible week as a time grid, and MUST show availability blocks when the answer carries them.

#### Scenario: A week renders as a time grid

- GIVEN an index page in calendar mode with `calendar.view` set to `"week"`
- WHEN it renders
- THEN its events appear in a time grid of that week
- AND rows the answer flags through `calendar.availabilityField` render as availability entries, apart from booked ones

### Requirement: Events of one group fold into one chip

An index page whose calendar config names `groupBy` MUST show the events of one day that share that field's value as one chip with their count.

#### Scenario: Three events of one group show as one chip

- GIVEN three events on one day that share their `groupBy` value
- WHEN the month renders
- THEN that day shows one chip for the group with the count 3

### Requirement: An event opens its record

Clicking an event in the month or the week MUST open its record when the page has a detail route.

#### Scenario: A click opens the record

- GIVEN an index page in calendar mode with a detail route
- WHEN the user clicks an event
- THEN the record's detail page opens
