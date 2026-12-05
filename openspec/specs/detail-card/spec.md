# detail-card Specification

## Purpose

TBD - created by archiving change detail-card-leading-chevron. Update Purpose after archive.

## Requirements

### Requirement: A collapsible card can lead with its chevron

A collapsible detail card with `chevronStart` SHALL draw its collapse button before the title, and no collapse button
after the header actions. The collapse button SHALL carry a translated name and `aria-expanded`.

#### Scenario: the ideal customer profile card
- **GIVEN** a collapsible card "Ideal customer profile" with `chevronStart` and an "Edit profile" action
- **WHEN** the card renders
- **THEN** the collapse button comes before the title, the action stands alone on the right
- **AND** the button reports `aria-expanded="true"` until it is pressed

### Requirement: An integration card shows its widget's subtitle

A detail card SHALL draw its `subtitle` under the title. The widget host SHALL hand an integration widget's `subtitle`,
translated, to its card.

#### Scenario: appointments on a case
- **GIVEN** the calendar widget with subtitle "From the calendar, linked to this case"
- **WHEN** the Taken tab opens for a Dutch reader
- **THEN** "Afspraken" reads "Uit de agenda, gekoppeld aan deze zaak" under it
