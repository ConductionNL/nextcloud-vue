## ADDED Requirements

### Requirement: A greeting band carries figures

The header widget SHALL draw each entry of `content.figures` as a stat tile at the right of the band, its value above its caption, and SHALL draw nothing there without the key.

#### Scenario: Four figures beside the greeting
- **GIVEN** a header widget with `greeting: true` and four figures, each a stat widget content with a source and a caption
- **WHEN** the dashboard renders it
- **THEN** the greeting SHALL sit at the left and four tiles at the right of the same band, each showing its count above its caption

#### Scenario: A malformed entry is skipped
- **GIVEN** `figures` holding an object, `null` and a string
- **WHEN** the widget renders
- **THEN** it SHALL draw one tile

#### Scenario: No figures, no change
- **GIVEN** a header widget without `figures`
- **WHEN** it renders
- **THEN** its layout SHALL be as before

@e2e exclude Asserted in tests/components/CnHeaderWidgetFigures.spec.js; the look is measured with compdiff on the KvK start page board.
