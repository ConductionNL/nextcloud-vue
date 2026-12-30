# board-pager-inert-next-ink Delta

## MODIFIED Requirements

### Requirement: A single page still draws its pager

Under the board look the table footer SHALL draw the page links on a single
page too: the current "1" and an inert "Next" (`aria-disabled`, no page
change), as the boards draw it. With more pages the footer SHALL read as
before. The inert "Next" SHALL be drawn in the main text colour, like the other
page links, and SHALL stay inert (`aria-disabled`, no page change, default cursor).

#### Scenario: Eighteen contacts

- **GIVEN** a board-look list with 18 records on one page
- **WHEN** the footer renders
- **THEN** it reads "18 of 18" at the start and "1", "Next" (inert) at the end

#### Scenario: The inert Next reads in the main ink

- **GIVEN** a board-look list with 18 records on one page
- **THEN** "Volgende" reads in the main text colour and does nothing when clicked
