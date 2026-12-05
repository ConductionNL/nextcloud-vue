## MODIFIED Requirements

### Requirement: The links widget's column count

CnLinksWidget SHALL lay out its links in `content.columns` columns, clamped to 1–8, with 3 when the value is not a
number.

#### Scenario: Eight tiles in one row

- **GIVEN** a links widget with eight links and `columns` 8
- **WHEN** it renders wider than the narrow breakpoint
- **THEN** the eight links stand in one row of eight equal columns

#### Scenario: Existing values unchanged

- **GIVEN** a links widget with `columns` from 1 to 6, or none
- **WHEN** it renders
- **THEN** it lays out as before
