# detail-header-reflows

## ADDED Requirements

### Requirement: The board detail header fits a 320px viewport (REQ-DHR-001)

On a viewport 320 CSS px wide, no element of a board-look detail page header MAY extend past the right edge of the
page. The title MUST wrap within the header, and a breadcrumb crumb that does not fit MUST end in an ellipsis.

#### Scenario: A client with a long name on a phone

- **GIVEN** the client "[Demo] Bakkerij De Gouden Korst"
- **WHEN** its page opens at 320 by 640 CSS px
- **THEN** the title wraps inside the header, the breadcrumb ends in an ellipsis, and the page does not scroll sideways
