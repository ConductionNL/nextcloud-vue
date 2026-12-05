# dashboard-header-actions-viewport (delta)

## ADDED Requirements

### Requirement: Off-viewport header actions fold into the Actions menu

When `headerActionsViewport` keeps a dashboard's header actions off the current window and the page draws its Actions menu, the page MUST offer those header actions as items of the Actions menu, opening the same dialogs and links as the buttons do on a wider window. Arrange page (`layoutPanel`) MUST then be an item of that menu, not a header button, and the header MUST NOT draw the auto-refresh button when the menu offers Refresh.

#### Scenario: My work on a phone

- GIVEN pipelinq's My work with `headerActionsViewport: "wide"`, the header actions New ticket and New contact, `layoutPanel` and an auto-refresh button
- WHEN the page renders in a 390px window
- THEN the header shows the title and the Actions button only
- AND the Actions menu lists New ticket, New contact and Arrange page besides Refresh and the help links

#### Scenario: My work on a computer

- GIVEN the same page
- WHEN it renders in a 1440px window
- THEN New ticket, New contact, Arrange page and the refresh button are in the header and not in the Actions menu

### Requirement: The chosen phone pill on a board page reads

On a board-look page, a compact segmented group drawn as pills on a phone (`phonePills`) MUST draw the label and count of the chosen pill in the background colour on its main-ink fill, and the other pills in the main ink.

#### Scenario: The All chip on My work

- GIVEN My work on a phone with the lens on All
- WHEN the chips render
- THEN "All 10" reads white on the dark pill
