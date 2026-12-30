# widget-lead-widgets Specification

## Purpose

TBD - created by archiving change widget-lead-widgets-in-card. Update Purpose after archive.

## Requirements

### Requirement: A card can lead with other widgets

A widget host that draws a card SHALL render the widgets `content.leadWidgetIds` names (found in `availableWidgets`)
inside that card, after the title row and before the widget's own content, in the listed order, each bare (no card of
its own). A lead widget whose `visibleWhen` does not hold SHALL draw nothing. An id that names no widget SHALL draw
nothing.

#### Scenario: DqZaakDocumenten

- **GIVEN** the Files card with `leadWidgetIds: ["case-document-verdicts-card"]` on a case type that reviews its documents
- **THEN** "4 van 7 beoordeeld" and its bar stand inside the Files card, above the file list

### Requirement: A card can end with other widgets

A detail card SHALL draw the widgets its `content.trailWidgetIds` names inside the card, after its own content, without
a card of their own, and only those whose `visibleWhen` holds against the record and its page context.

#### Scenario: goals under the plan
- **GIVEN** the Zaakplan card with `trailWidgetIds: ["case-goals"]`
- **THEN** the goals row is drawn inside the Zaakplan card, under the plan rows
