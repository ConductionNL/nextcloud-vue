## ADDED Requirements

### Requirement: A detail header can draw a line under the name

A detail page SHALL draw a line under the record's name when its configuration declares `headerLine`, filled from the record as the header meta line is. When `headerLine` is a list, the first entry whose condition holds for the record, or that has no condition, SHALL give the line. No holding entry, or a line with no value, SHALL draw nothing.

#### Scenario: A KVK case says who filed it
- **GIVEN** a case page with `headerLine: "Ingediend via {intakeChannel} op {receivedAt|longdate}"`
- **WHEN** the page renders a case received through the website
- **THEN** the line under the name SHALL read the channel and the date

#### Scenario: Per kind of case
- **GIVEN** `headerLine` as a list whose first entry holds for annual-accounts cases only
- **WHEN** the page renders an annual-accounts case
- **THEN** the line SHALL be that entry's

### Requirement: A detail header can draw a tile beside the name

A detail page SHALL draw a square tile with the configured icon before the record's name when its configuration declares `headerTile` with an icon and the tile's condition, if any, holds. Without `headerTile` no tile SHALL be drawn.

#### Scenario: A company page
- **GIVEN** a company page with `headerTile: { icon: "OfficeBuildingOutline" }`
- **WHEN** the page renders a company
- **THEN** a tile with the building icon SHALL stand left of the name, hidden from assistive technology

### Requirement: A detail header carries the states its record is in

A detail page SHALL add, for every `headerStateWhen` entry whose condition holds for the record, the class `cn-detail-page__header--state-<state>` to the header and the state's name to its `data-header-state` attribute. A state name that is not lowercase letters, digits and dashes SHALL be ignored. The library SHALL draw nothing of its own for a state.

#### Scenario: A late annual-accounts case
- **GIVEN** a case page with `headerStateWhen: [{ when: <deadline passed and not closed>, state: "late" }]`
- **WHEN** the page renders a case past its deadline
- **THEN** the header SHALL carry `cn-detail-page__header--state-late` and `data-header-state="late"`, and a theme MAY draw its top line red

### Requirement: A detail header can put its actions below for some records

A detail page SHALL put the header buttons on a row under the title for a record its `headerActionsBelowWhen` (a local `visibleWhen`) holds for, and beside the title for any other record. `headerActionsBelow: true` SHALL keep putting them below for every record.

#### Scenario: Two KVK case types on one page
- **GIVEN** a case page with `headerActionsBelowWhen: { field: <the case's type>, value: <the annual-accounts filing type> }`
- **WHEN** it renders an annual-accounts case and a sole-proprietorship case
- **THEN** the filing case's actions SHALL sit under the header line (kvk/DqCaseAnnualAccounts) and the other case's on the pills row (kvk/DqCaseSoleProprietorship)
