## ADDED Requirements

### Requirement: A detail page can draw its tab strip in the header

A detail page with `tabsInHeader` SHALL draw the tab strip of its first `tabs` widget as the last row of its header, each tab with its label and count, the open tab marked selected. Choosing a tab there (click, arrow keys, Home, End) SHALL open that tab in the widget. While the header draws the strip the widget SHALL NOT draw its own; without `tabsInHeader`, or when the widget is gone, the header SHALL draw no strip and the widget SHALL keep its own.

#### Scenario: A company's tabs in its header card
- **GIVEN** the kvk company page with `tabsInHeader` and a tabs widget with Overzicht, Vestigingen (countField establishments) and Functionarissen (countField officers)
- **WHEN** it renders Groenwerk Van Dijk B.V. with one establishment and two officers
- **THEN** the header card SHALL end with the strip "Overzicht", "Vestigingen 1", "Functionarissen 2" with Overzicht selected, as kvk/DqCompany draws it
- **AND** the body SHALL show the Overzicht panel without a second strip

#### Scenario: Opening a tab from the header
- **WHEN** the reader clicks "Functionarissen" in the header strip
- **THEN** the widget SHALL show the Functionarissen panel and the header SHALL mark that tab selected
