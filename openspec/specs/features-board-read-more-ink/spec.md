# features-board-read-more-ink Specification

## Purpose

TBD - created by archiving change features-board-read-more-ink. Update Purpose after archive.

## Requirements

### Requirement: The Learn more button keeps the main ink under a theme

CnFeaturesBoard SHALL draw a feature card's "Learn more" button in the main ink without an underline, also under a
theme that paints every link in its link colour.

#### Scenario: Board PqRoadmap under the NL Design theme

- **WHEN** a user opens Functies en roadmap with the NL Design theme on
- **THEN** every "Lees meer" button on the feature cards is in the main ink, not the link colour
- **AND** it has no underline, also after it was visited
