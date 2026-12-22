# widget-header-actions Specification

## Purpose

TBD - created by archiving change self-titled-widget-header-actions. Update Purpose after archive.

## Requirements

### Requirement: A self-titled widget draws its header actions beside its title

A widget that draws its own title (registry `ownsTitle`) and declares a `headerActions` prop SHALL receive the
widget definition's resolved `headerActions` and draw them in its own title row. The card that holds it SHALL NOT
draw them again.

#### Scenario: Board PqKlant Activiteit

- **WHEN** a client page shows the Activity timeline with the header actions Link email and Compose in Mail
- **THEN** both buttons stand in the title row of the card, to the right of "Activity"
- **AND** no row of buttons stands above the title

#### Scenario: A self-titled widget without the prop

- **WHEN** a self-titled widget that does not declare `headerActions` has manifest header actions
- **THEN** the card around it draws them in its header, as before

### Requirement: A widget declares buttons for its card header

A widget definition SHALL take `headerActions`, a list of `{ label, icon?, variant?, visibleWhen?, action }`. An
entry without a label or an action object SHALL be ignored. The label SHALL go through the host's translate.
`visibleWhen` SHALL be decided on the record, and an entry whose condition the page cannot decide SHALL be left out.
A click SHALL dispatch `action` through the page's dispatcher with `@objectId` and `@object.<field>` resolved.

#### Scenario: DqZaak "Flows"

- **GIVEN** the case's flow-runs widget with a header action "Run flow" that opens a dialog
- **THEN** the "Flows" card shows "Flow uitvoeren" in its title row, and a click opens the dialog for this case

### Requirement: The card that titles a widget draws its header actions

On a card surface CnDetailWidgetHost SHALL provide the resolved buttons, and the outermost CnWidgetWrapper or
CnDetailCard below it SHALL draw them in its title row; a card inside that card SHALL NOT draw them again. A title-less
card SHALL get a header for them. In bare mode the host SHALL provide none, and CnTabsWidget SHALL draw a single
widget's buttons in its panel heading, or on a row of their own when the panel has no heading.

#### Scenario: DqZaakHistorie

- **GIVEN** the history tab's widget with a header action "Add note"
- **THEN** "Notitie toevoegen" stands beside the panel's title, not inside the widget

### Requirement: A widget header button can open a sidebar tab

A widget header action whose action is `{ type: "open-sidebar-tab", tab }` SHALL open the page's object sidebar and request that tab, without going through the page's action dispatcher. Where the page provides no object sidebar state the button SHALL be left out.

#### Scenario: DqZaakBetrokkenen Toegang "Delen"

- GIVEN the case page with its object sidebar, and the Toegang card declaring `headerActions: [{ label: "Share", action: { type: "open-sidebar-tab", tab: "sharing" } }]`
- WHEN the user clicks "Delen"
- THEN the sidebar opens on the Sharing tab

#### Scenario: no object sidebar

- GIVEN the same card on a page without an object sidebar
- THEN the card draws no "Delen" button
