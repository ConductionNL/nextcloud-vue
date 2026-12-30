# detail-header-reflows Specification

## Purpose

TBD - created by archiving change detail-header-reflows. Update Purpose after archive.

## Requirements

### Requirement: The board detail header fits a 320px viewport (REQ-DHR-001)

On a viewport 320 CSS px wide, no element of a board-look detail page header MAY extend past the right edge of the
page. The title MUST wrap within the header, and a breadcrumb crumb that does not fit MUST end in an ellipsis.

#### Scenario: A client with a long name on a phone

- **GIVEN** the client "[Demo] Bakkerij De Gouden Korst"
- **WHEN** its page opens at 320 by 640 CSS px
- **THEN** the title wraps inside the header, the breadcrumb ends in an ellipsis, and the page does not scroll sideways

### Requirement: The board index header fits a 320px viewport (REQ-DHR-002)

On a viewport 512 CSS px wide or narrower, the header buttons of a board-look index or store page MUST take the row
under the title, so the title keeps the width of the header, and the Filter unit and view switch of the actions bar
MUST wrap rather than extend past the right edge.

#### Scenario: The leads list on a phone

- **GIVEN** the Leads index page with Download and New lead in its header
- **WHEN** it opens at 320 by 700 CSS px
- **THEN** the title "Leads" is shown whole, the buttons sit under it, and nothing in the header or the actions bar
  passes the right edge
