## ADDED Requirements

### Requirement: An object list can end in a sum of its rows

With `content.footerSum` CnObjectListWidget SHALL write the sum of the `field` over every row of the list, not only the page shown, on the left of the footer links row. With `weight` it SHALL also write the sum of each row's value times its weight, read off the row or off the element of an inlined list matched on row fields, divided by `scale` (default 100). Amounts SHALL be money in the reader's language, rounded to `round` when set.

#### Scenario: Mijn leads sums the open leads and weighs them by their stage

- **GIVEN** four open leads of 24.000, 18.500, 9.800 and 6.400 euro in stages with probability 50, 30, 10 and 90, the pipeline inlined with `extend`
- **WHEN** the list declares `footerSum` with `text` "Open: {sum} · gewogen {weighted}", `round` 100 and a weight through `pipeline.stages` matched on `stage`
- **THEN** the footer reads "Open: € 58.700 · gewogen € 24.300" beside the "Alle leads" link

#### Scenario: The sum covers rows beyond the page

- **GIVEN** a list with `limit` 1 over two leads
- **THEN** the sum counts both leads

### Requirement: An object list column can show each row's next step

A column with `nextStep` (`register`, `schema`, `foreignKey`, optional `filter`, `titleField`, `dateField`, `fallbackField`) SHALL show for each row the related record with the earliest date whose `foreignKey` holds the row's id, as its title and short agenda date, or its `fallbackField` without a date. The records of all rows SHALL be read in one request per column. A row without one, or a failed read, SHALL leave the cell empty.

#### Scenario: A lead shows its earliest open task

- **GIVEN** a lead with the open tasks "Offerte versturen" due 15 December and another due 30 December
- **THEN** the next step cell reads "Offerte versturen · ma 15 dec"

### Requirement: An object list row can open a page of another app

With `content.rowLink: { app, path }` a row click SHALL open `/apps/<app><path>` with the `{field}` tokens of the path filled from the row; a modified or middle click SHALL open it in a new tab. A row without a value for a token SHALL open nothing. `rowLink` SHALL win over `rowRoute`.

#### Scenario: A lead on the dashboard opens in pipelinq

- **GIVEN** `rowLink` `{ app: "pipelinq", path: "/leads/{id}" }` on a list in launchpad
- **WHEN** the user clicks the lead Uitbreiding met Decidiq
- **THEN** the browser opens that lead's page in pipelinq

### Requirement: A header link to a URL carries its query parameters

A header link with an `href` and a `query` SHALL add the query to the href as parameters, after any query the href already holds and before its fragment. Empty values SHALL be left out.

#### Scenario: The pipeline link names its pipeline

- **GIVEN** the header link `{ label: "Pijplijn Uitbreidingen", href: "/index.php/apps/pipelinq/pipeline", query: { pipeline: "uitbreidingen-bij-klanten" } }`
- **THEN** it links to `/index.php/apps/pipelinq/pipeline?pipeline=uitbreidingen-bij-klanten`
