# detail-page-board-look Specification

## Purpose

TBD - created by archiving change board-detail-cards-20-apart. Update Purpose after archive.

## Requirements

### Requirement: Board detail cards stand 20px apart

In the board look CnDetailPage SHALL build its body grid with 8px under each item and the grid margin (12px) on the
other sides, so a card stacked under another stands 20px below it, as the boards draw it. Without the look the grid
SHALL keep one margin on every side.

#### Scenario: DqHandhaving

- **GIVEN** the LHS advice page in the board look, "De overtreding" stacked under the matrix card
- **THEN** "De overtreding" starts 20px under the matrix card, not 24px

#### Scenario: Nextcloud look

- **GIVEN** a detail page without the board look
- **THEN** its body grid gets no `marginBottom`

### Requirement: Board header chips follow the breadcrumb

Under the board look, CnDetailPage SHALL render the `headerFields` chips on row
2 directly after the breadcrumb, followed by the middle dot and the meta line.
The dot SHALL show only when a meta line follows a breadcrumb or chips. The
chips list SHALL take no margin of its own on that row.

#### Scenario: The slug pill sits between the breadcrumb and the count

- **GIVEN** a board detail page with a breadcrumb, `headerFields: [{ key: "slug", format: "pill" }]` and a meta line
- **WHEN** the header renders
- **THEN** row 2 reads breadcrumb, chips, dot, meta in that order

#### Scenario: Chips without a meta line draw no dot

- **GIVEN** a board detail page with chips and no meta line
- **WHEN** the header renders
- **THEN** row 2 has the chips and no dot

### Requirement: A board header pill takes the soft ink

Under the board look, a header chip with `format: "pill"` in the detail
header's second row SHALL draw its text in the board's soft text colour.

#### Scenario: The organisation slug

- **GIVEN** the DqTenant header with the slug chip "waterland"
- **WHEN** it renders under the board look
- **THEN** the pill's text takes `--cn-board-text-soft`
