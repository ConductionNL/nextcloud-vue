# saved-views Specification

## Purpose

TBD - created by archiving change applied-view-no-own-chip. Update Purpose after archive.

## Requirements

### Requirement: The applied view names itself, not its filters

While a saved view is applied, the Active line SHALL NOT show a chip for a filter value the view sets itself.

#### Scenario: Wacht op inwoner
- **GIVEN** the view "Wacht op inwoner" (waitingOnApplicant: true) is applied
- **THEN** the Active line SHALL show no "Wacht op inwoner: true" chip

### Requirement: The board look offers Save view once the view has changed

In the board look the toolbar's Save view SHALL show only when the view differs from the one opened: after the reader
changed it (filters, search, order, columns, quick filters, board narrowing or column field), or, with no saved view
open, while the address filters the list. It SHALL go away when a saved view is opened or the view is saved. The Nextcloud look SHALL keep the button.

#### Scenario: DqTeamwachtrij

- GIVEN the team queue as it opens
- THEN the toolbar holds the type chips, Filter and the view switch, and no Weergave opslaan

#### Scenario: DqZaken

- GIVEN the reader sets the team and status filters
- THEN Weergave opslaan shows

### Requirement: A default view names itself, not its filters

While a view the page ships (`defaultSavedViews`) is applied, the Active line SHALL NOT show a chip for a filter value the view sets itself or locks (`overrides.lockedFilters`). A filter the reader adds keeps its chip.

#### Scenario: Kamervragen
- **GIVEN** the default view `parliamentary-questions` (filters caseTypeIdentifier kamervragen, isDraft false; locked statusHiddenInLists false) is applied
- **THEN** the Active line SHALL show no "Zaaktype", "Concept" or "Status verborgen in lijsten" chip

#### Scenario: A filter on top
- **GIVEN** that view is applied and the reader filters on a behandelaar
- **THEN** the Active line SHALL show the behandelaar chip only

### Requirement: An index page can leave the saved-view chips out of the toolbar

With `config.savedViewChips: false` an index page in the board look SHALL draw no saved-view chips in the toolbar and
SHALL keep the Save view button. Without the key the chips SHALL draw as before.

#### Scenario: DqZaken

- **GIVEN** dossiq's case list with `savedViewChips: false` and several saved views
- **THEN** the toolbar shows "Weergave opslaan" and no view chips, and the views are listed in the side panel

### Requirement: The saved-view dialogs are board dialogs

The saved-view edit, share and presentation dialogs SHALL render through CnDialog, so that under the board look they draw
the board dialog header with its round close button.

#### Scenario: DqFilterBewerken

- **GIVEN** the edit-view dialog in the board look
- **THEN** its close control is the board's 36px round button

### Requirement: the saved-view edit dialog draws the board's form in the board look

In the board look the edit dialog MUST label the name above its field and MUST offer the criteria as two choice cards, "Keep what is saved" and "Replace with the current search term, filters and sort". Each card MUST describe what the view would then hold, as sentences of filters, search term and sort. The Nextcloud look MUST keep its form.

#### Scenario: editing a view on the case list
- GIVEN a saved view "Wacht op inwoner" on status, sorted by deadline ascending, and a list searching "parkeer"
- WHEN its edit dialog opens in the board look
- THEN "Keep what is saved" reads its status filter and "Sorted by deadline, ascending."
- AND "Replace with …" reads the current search term, filters and sort

### Requirement: The address may name a view by its uuid

`?savedView=` SHALL apply the view whose id, slug or uuid it names.

#### Scenario: A menu entry with the uuid
- **GIVEN** a view with id 3 and uuid 551f656a-…
- **WHEN** the page opens on `?savedView=551f656a-…`
- **THEN** that view SHALL be applied

### Requirement: An index page can share the open view from the toolbar

With `config.savedViewShare: true` an index page SHALL draw "Share: {name}" beside Save view while a stored saved view the reader owns is open, and the button SHALL open the saved-view share dialog for that view. A default view, a view shared with the reader and a page without the key SHALL draw no share button.

#### Scenario: PqTicketsSelectie

- **GIVEN** pipelinq's tickets list with `savedViewShare: true` and the reader's own view "Klachten deze week" open
- **THEN** the toolbar shows "Delen: Klachten deze week" beside "Weergave opslaan"
- **WHEN** the reader clicks it
- **THEN** the dialog "Weergave delen: Klachten deze week" opens, and saving it stores the audience on the view

#### Scenario: A view shared with the reader

- **GIVEN** a view a colleague shared with the reader is open
- **THEN** the toolbar shows no share button

### Requirement: One way to save a view

When the page header carries a `save-view` button, the toolbar SHALL NOT draw its own Save view button.

#### Scenario: The search page
- **GIVEN** a header with "Zoekopdracht opslaan"
- **THEN** the toolbar SHALL show no "Weergave opslaan"
