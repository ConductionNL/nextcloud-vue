# flow-board Specification

## Purpose

Draw the head of a board flow page in the cards layout as board DqFlow does.

## Requirements

### Requirement: The flow's name is the page heading

A board-look flow page SHALL draw the flow's name as the page's level one heading.

#### Scenario: The flow page has a heading of its own

- GIVEN a board-look flow page for the flow "Omgevingsvergunning regulier"
- WHEN the page is drawn
- THEN its `h1` reads "Omgevingsvergunning regulier"

### Requirement: A page can keep the Active switch's name fixed

A board-look flow page SHALL name the switch that turns the flow on Active or Paused after the flow's state, unless
the page sets `toggleLabel: "fixed"`; then the switch SHALL be named Active whatever the state, and the switch alone
SHALL show whether the flow runs.

#### Scenario: A paused flow with a fixed label

- GIVEN a flow page with `config.toggleLabel: "fixed"` and a flow that is switched off
- WHEN the page is drawn
- THEN the switch is named Active and is not checked

### Requirement: The cards layout spaces its head as the board

In the board look, a flow page in the cards layout SHALL put its head, notice and cards 20px apart, the title row 4px
under the head's top and the path 6px under the title row with 8px of head below it, and SHALL draw the notice
without margins of its own. The canvas layout SHALL keep its own spacing.

#### Scenario: The cards start 20px under the notice

- GIVEN board DqFlow's flow page in the board look
- WHEN the page is drawn
- THEN the notice starts 20px under the head and the cards 20px under the notice

### Requirement: The board-look flow title is the page title

In the board look, a flow page's `h1` SHALL be set as every board page title: 28px, weight 700, line height 1.2, in
both layouts. In the cards layout the title SHALL sit at the top of its row beside the header buttons, and the Active
switch's row SHALL be as tall as the buttons. The Nextcloud look SHALL keep its own title.

#### Scenario: The flow title stands as the other board titles

- GIVEN board DqFlow's flow page in the board look
- WHEN the page is drawn
- THEN its title is 28px at weight 700 with a 33.6px line, level with the tops of the header buttons

### Requirement: The cards layout sets its cards as the board

In the board look, a flow page in the cards layout SHALL start its palette, canvas and inspector cards at the top of
their row, each as tall as its own content, with the canvas card 542px tall. The palette SHALL set its app labels in
the muted ink at a 1.2 line, its steps without the core button margin, "More steps" as a 400 link without a button's
height, and its note at a normal line. A step card on the canvas SHALL set its name at a 1.2 line and its pill at 12px
with 2px by 8px of padding. The inspector SHALL set its outcomes 8px by 16px apart at 14px without cell padding, the
step names at weight 500, and the log summary at a normal line. The canvas layout and the Nextcloud look SHALL keep
their own.

#### Scenario: The palette is as tall as its steps

- GIVEN board DqFlow's flow page in the board look, with four palette groups and ten steps
- WHEN the page is drawn
- THEN the palette card ends under its note, steps 41px apart, and the canvas card is 542px tall beside it

### Requirement: The flow board header draws the board's switch and icons

The flow board header MUST draw Active as an accessible switch at the board's size with its label beside it, put a check
icon on Save, and an icon on the test button.

#### Scenario: Pausing a flow
- GIVEN an active flow
- WHEN the user presses the Active switch
- THEN the switch reads unchecked, the label reads "Paused" and the flow is marked changed

### Requirement: The flow board inspector edits the selected step's settings and names its outcomes

The inspector MUST show the selected step's set and required settings as editable fields that write to the step as
undoable edits, disabled on a locked flow, and MUST list each outgoing line with its name and target step.

#### Scenario: Choosing a stored decision table
- GIVEN "Welstand nodig?" is selected and its catalogue entry offers stored tables as options
- WHEN the user picks "Parkeerzones" under Beslistabel
- THEN the step's tableRef changes and the flow is marked changed

#### Scenario: Outcomes
- GIVEN lines "Ja" to "Deelzaak welstandsadvies" and "Nee" to "Besluit publiceren"
- THEN the inspector lists "Ja  Deelzaak welstandsadvies" and "Nee  Besluit publiceren"

#### Scenario: Outcomes named by their exit
- GIVEN "Welstand nodig?" has exits "ja" and "nee" and unnamed lines leave by them to "Deelzaak welstandsadvies" and "Besluit publiceren"
- THEN the inspector lists "Ja  Deelzaak welstandsadvies" and "Nee  Besluit publiceren" (an exit's own label wins over its id)

#### Scenario: A stored table named by its key
- GIVEN the step's tableRef is the key "dossiq.welstandsgebieden-zuiddrecht" and the listed tables carry that key
- THEN Beslistabel shows "Welstandsgebieden Zuiddrecht" and lists no extra option for the key

#### Scenario: A locked flow
- GIVEN a retired flow
- THEN the fields are disabled and a write is refused

### Requirement: A flow step on the board canvas is a card with its app pill

With `nodeLook: card` the flow board MUST draw each step as a card with the step's name and one pill naming the app that
does the step, followed by the page's short type when the palette gives one, in the palette group's tone. A start step
MUST read "Start".

#### Scenario: A curated step
- GIVEN the palette group Dossiq with pill "dossiq" lists `dossiq.askPerson` with short "persoon vragen"
- WHEN a step of that type is on the canvas
- THEN its card shows the step's name and the pill "dossiq · persoon vragen" in the primary tone

#### Scenario: A step outside the palette
- GIVEN a step whose type no palette group names
- THEN its pill reads the providing app's display name

#### Scenario: The start step
- GIVEN the flow's trigger step
- THEN its pill reads "Start"

### Requirement: A flow page can curate its palette

A flow page MAY name its palette's groups and steps. The board MUST then draw only those, in the page's order and words,
and MUST keep every other catalogue step reachable through "More steps".

#### Scenario: A curated palette
- GIVEN a flow page with `paletteGroups` naming four groups and nine catalogue steps
- WHEN the flow board draws the palette
- THEN it shows those groups and steps in that order under the page's labels
- AND a step the catalogue does not offer is left out

#### Scenario: Every other step stays reachable
- GIVEN a curated palette
- WHEN the user presses "More steps"
- THEN the searchable picker with the whole catalogue opens

#### Scenario: No curation
- GIVEN a flow page without `paletteGroups`
- THEN the palette lists the whole catalogue grouped per app, as before

### Requirement: A flow page can save edits as the next version

A flow page with `saveAsVersion` MUST let the author edit a published flow in place, and Save MUST publish the edits as
the flow's next version, leaving runs already started on their version. Without it a published flow MUST stay
read-only.

#### Scenario: Editing a published case type flow
- GIVEN a published flow at version 4 on a page with `saveAsVersion`
- WHEN the author adds a step and presses Save
- THEN the flow is drafted, the edited graph is written onto the draft and the draft is published as version 5

#### Scenario: An ordinary flow page
- GIVEN a published flow on a page without `saveAsVersion`
- THEN the canvas is read-only and offers to create a draft version

#### Scenario: The path meta
- GIVEN `metaParts: ["version"]` and `metaNote: "changes apply to new cases"`
- THEN the path reads "version 4 · changes apply to new cases" after the flow's name

### Requirement: The flow board path names every level and carries the pill

With `breadcrumb` CnFlowBoard SHALL draw each crumb as its own link before the flow's name, a crumb without an href
linking to the flow list, and SHALL draw its pill at the start of the path row rather than beside the title. Without
`breadcrumb` it SHALL draw the one `listLabel` link.

#### Scenario: DqFlow

- **GIVEN** `breadcrumb: [{ label: "Instellingen", href: "/index.php/settings/admin/dossiq" }, { label: "Flows" }]` and pill "Flow van zaaktype"
- **THEN** the path reads "Flow van zaaktype Instellingen / Flows / Omgevingsvergunning regulier" with two links

### Requirement: The flow board notice can name the flow

CnFlowBoard SHALL replace `{name}` in its notice with the flow's name.

#### Scenario: DqFlow

- **GIVEN** the notice "Deze flow is de werkwijze van het zaaktype {name}." on the flow Omgevingsvergunning regulier
- **THEN** the notice reads "Deze flow is de werkwijze van het zaaktype Omgevingsvergunning regulier."

### Requirement: The canvas frames the graph clear of floating chrome

A graph canvas given `fitInset` SHALL frame the graph, on first render and from its fit control, inside the canvas
less the inset on each side. A canvas flow page SHALL pass the reach of its canvas toolbar, run card and side panel
as that inset, measured when the canvas fits, and SHALL give the canvas a definite height.

#### Scenario: Editing a flow on the canvas layout

- **GIVEN** a flow opened on a `layout: "canvas"` page with the toolbar floating over the top of the canvas
- **WHEN** the steps have their size and the canvas frames them
- **THEN** the top step stands below the toolbar
- **AND** a click on that step selects it

#### Scenario: A canvas without floating chrome

- **GIVEN** a graph canvas without `fitInset`
- **WHEN** it renders
- **THEN** Vue Flow frames the graph on init with its own padding, as before

### Requirement: A run on a board flow page shows no editing chrome

A board-look flow page that shows a run SHALL hide the canvas toolbar's editing buttons (add a step, arrange, undo)
and SHALL NOT show the read-only lock, version, unsaved, owner, missing-ends or catalogue notices. Notices about the
run itself (a refused request, a replay over another graph, skipped steps) SHALL stay.

#### Scenario: A run of a published flow

- **GIVEN** a published flow opened on `?run=<uuid>` on a board-look page
- **WHEN** the run is shown
- **THEN** no "Add a step", arrange or undo button is drawn
- **AND** neither "This version is read-only" nor "This is version 1 of the flow" is shown

#### Scenario: Editing the same flow

- **GIVEN** the same published flow without a run
- **WHEN** the editor is shown
- **THEN** the lock notice and the editing buttons are drawn as before

### Requirement: A run on the canvas shows each step's outcome

An open run SHALL show on the canvas as it ended, without a replay, in either layout: each step it logged SHALL carry its
outcome in colour and in words and the number of log lines it wrote; a step a finished run did not reach SHALL read
"Not run"; the lines it took SHALL stand out and the others step back. A replay SHALL play over this picture and leave
it when it ends. Over unsaved changes the picture SHALL NOT be drawn.

#### Scenario: Opening a finished run

- **GIVEN** a finished run where one branch of a switch ran
- **WHEN** the run is opened
- **THEN** every step that ran shows its outcome and its count of log lines without a click
- **AND** the step on the other branch reads "Not run" and its line steps back

### Requirement: A flow page can be laid out as a canvas page

A flow page with `layout: "canvas"` SHALL draw the header actions on a row under the title, Check and Run with their
icons; the canvas without a card frame; the validity as a pill in the canvas toolbar beside a side panel toggle; and
the inspector as a floating panel over the canvas with a close button. The panel SHALL be drawn while a step is
selected, a test result is open, a run is open or the toggle opened it, and SHALL be hidden otherwise. In a run the
header SHALL hold the run's status pill and a warning count pill when steps warned, and the run card SHALL stand over
the canvas. Without `layout` the page SHALL keep the card layout.

#### Scenario: The editor with no step selected

- **GIVEN** a flow page with `layout: "canvas"` and no step selected
- **WHEN** the page is drawn
- **THEN** no inspector panel is drawn
- **AND** the canvas toolbar shows the validity pill and the side panel toggle

#### Scenario: Selecting a step

- **GIVEN** the same page
- **WHEN** a step is selected
- **THEN** the inspector panel is drawn with a close button
- **AND** closing it clears the selection and hides the panel

#### Scenario: A run

- **GIVEN** the same page on `?run=<uuid>` for a finished run where one step warned
- **WHEN** the page is drawn
- **THEN** the header shows the run's status pill and "1 step with a warning"
- **AND** the run card stands over the canvas and the side panel holds the log tabs

### Requirement: A canvas flow page has a More menu and names its last run

A flow page with `layout: "canvas"` SHALL draw a More menu in its header, in the editor and in a run. In a run the
header SHALL keep the buildiq button and the More menu. In the editor the path line SHALL start with a neutral pill
naming the newest run's date and outcome. The meta part `saved` SHALL add when the flow was last saved to the version.

#### Scenario: The editor

- **GIVEN** a flow with runs on a canvas page
- **WHEN** the page opens
- **THEN** the header has a More menu with "Show runs"
- **AND** the path line starts with "Last run {date} {outcome}"

#### Scenario: A run

- **GIVEN** the same page on `?run=<uuid>`
- **THEN** the header keeps the More menu, with "Play on the canvas" and "Back to the flow"

#### Scenario: The card layout

- **GIVEN** a flow page without `layout`
- **THEN** no More menu and no last run pill are drawn

### Requirement: A canvas run shows its legend as one card with the zoom

In a run on a canvas page the outcome legend SHALL be titled "Outcome per step", SHALL name the taken and the not
taken route, and SHALL stand in the canvas toolbar (CnFlowDetail `toolbar-start`) with the zoom and the side panel
toggle. The canvas corner controls SHALL carry icons and accessible names.

#### Scenario: The legend

- **GIVEN** a run on a canvas page
- **THEN** the canvas toolbar holds "Outcome per step", the outcome pills, "Taken route" and "Not taken"
- **AND** no separate legend is drawn under the canvas

### Requirement: The canvas inspector and run panel read as the boards draw them

On a canvas page the inspector of a selected step SHALL show the step's kind and type over its name with the close
button beside it, a step name field, each setting's description under it, a switch with a description as a card, the
step's recent log lines without a disclosure, and a footer with Delete step and a primary Done. In a run, the step tab
SHALL show the step's kind and type, name, outcome and timing, a note when the step failed and the flow went on, and
"Edit this step" and "Play on the canvas"; the run card's buttons SHALL carry their icons.

The step name field SHALL be drawn in the card layout too.

A step SHALL be drawn with what the author called it, `name` or else `label`, under a small line with its kind, and the
summary of its settings under that. A step without a name SHALL keep its type over the summary.

#### Scenario: A selected step

- **GIVEN** a canvas page with step "Mail the resident" selected
- **THEN** the inspector says "Action · Send an e-mail" over "Mail the resident"
- **AND** a "Step name" field holds the name and writes it back
- **AND** "Recent log lines of this step" is open

#### Scenario: A step in a run

- **GIVEN** a run where step "Post" failed and the flow went on
- **WHEN** "Post" is selected in the "This step" tab
- **THEN** the tab shows "Post", its "Warning" pill and the note that the run went on
- **AND** "Play on the canvas" asks the canvas to replay the run

### Requirement: A flow page manifest can name its layout

The app manifest schemas SHALL accept `config.layout` as the dashboard layout array or as the word `canvas` or `cards`,
and SHALL refuse any other word.

#### Scenario: PqFlow's manifest

- **GIVEN** a `flow` page with `config.layout: "canvas"`
- **WHEN** the manifest is validated
- **THEN** it is valid
- **AND** `config.layout: "grid"` is not
