# board-tabs-widget-border Specification

## Purpose

The folder tabs and the widget card they open onto share one border.

## Requirements

### Requirement: Board folder tabs draw the widget card border

In the board look every folder tab, open or not, SHALL draw its outline in `--cn-board-hairline`, the token of the widget
card border (`--color-border` unless the theme sets it), at 1px. The Nextcloud look is unchanged.

#### Scenario: DqZaak tab strip over the Overzicht card

- **GIVEN** a case detail page in the board look
- **THEN** "Overzicht", "Documenten", "Contact", "Taken" and "Historie" draw the same 1px border colour as the card below
