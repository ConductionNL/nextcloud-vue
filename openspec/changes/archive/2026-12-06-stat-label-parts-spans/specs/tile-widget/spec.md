# tile-widget delta

## ADDED Requirements

### Requirement: The parts of a board stat label are addressable
A board-look stat tile whose label reads "<source> · <name>" MUST render the source, the separator and the name as
three elements (`cn-kpi-card__title-source`, `cn-kpi-card__title-sep`, `cn-kpi-card__title-rest`), so a host can stack
or restyle them. The rendered text and the default look MUST stay unchanged.

#### Scenario: the name and the separator have spans of their own
- GIVEN the board look and a stat tile labelled "dossiq · Cases"
- WHEN the tile renders
- THEN `.cn-kpi-card__title-sep` holds "·" and `.cn-kpi-card__title-rest` holds "Cases"
- AND the title text still reads "dossiq · Cases"

#### Scenario: a label without a source keeps one piece of text
- GIVEN the board look and a stat tile labelled "Open cases"
- WHEN the tile renders
- THEN no source, separator or name span is rendered
