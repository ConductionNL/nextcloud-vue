# filter-widget-reflows Specification

## Purpose

TBD - created by archiving change filter-widget-reflows. Update Purpose after archive.

## Requirements

### Requirement: The workspace filter widget fits a 320px viewport (REQ-FWR-001)

On a viewport 640 CSS px wide or narrower, an inline select of `CnWorkspaceFilterWidget` MUST be able to shrink below
NcSelect's 260px minimum to the width its row leaves, and the chips row MUST NOT be wider than the card it sits in;
a phone pill group wider than the row scrolls inside it.

#### Scenario: My work on a phone

- **GIVEN** pipelinq's My work page with its scope chips and the Priority, Pipeline and Sorting selects
- **WHEN** it opens at 320 by 700 CSS px
- **THEN** no select extends past the right edge of the page, and the chips stay inside their card
