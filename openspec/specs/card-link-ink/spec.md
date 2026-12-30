# card-link-ink Specification

## Purpose

Keep a link on a card readable in both themes.

## Requirements

### Requirement: A link on a card is not drawn in the on-primary ink

A link drawn on a card or notice ground (the tasks widget's "All tasks of this case in Tasks", the notice widget's link) SHALL take `--color-primary-element-light-text`, else the main text colour, and SHALL NOT take `--color-primary-element-text` or its `-dark` variant, which are the ink for text on a primary fill (dossiq#5371, WCAG 2.2 1.4.3).

#### Scenario: The tasks link in the light theme

- **GIVEN** a case's Tasks tab with no tasks, in the light theme
- **THEN** the link "All tasks of this case in Tasks" SHALL not be white on the white card
