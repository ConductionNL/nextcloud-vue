# files-browser

**Status**: implemented
**Scope**: nextcloud-vue
**Archived changes**: [file-comments-in-the-files-browser](../../changes/archive/2026-12-05-file-comments-in-the-files-browser/)

## Purpose

What `CnFilesBrowser` offers on the files it lists. This spec starts with the comments Nextcloud stores on a file;
earlier files-browser behaviour lives in the specs of the changes that built it.

## Requirements

### Requirement: The files browser shows the comments Nextcloud stores on a file

`CnFilesBrowser` SHALL offer a Comments action on every file row when the
host asks for it, opening the comments Nextcloud already stores against
that file over its comments DAV endpoint. The panel SHALL list each comment
with its author, its moment and its text, newest first, and SHALL let the
reader add one. The library SHALL store no comment of its own: the platform
owns them, and a second store is a second answer.

#### Scenario: A reader adds a comment without leaving the page

- **GIVEN** a files browser with comments asked for, on a folder holding one file
- **WHEN** the reader opens Comments on that row and posts a sentence
- **THEN** the comment SHALL be stored against that file
- **AND** it SHALL appear in the Files app's own sidebar for the same file

#### Scenario: A row says how many comments a file carries

- **GIVEN** a file with three comments and a file with none
- **WHEN** the folder renders
- **THEN** the first row SHALL show three
- **AND** the second row SHALL show no count at all

### Requirement: An instance without comments offers no comments action

`CnFilesBrowser` SHALL ask once whether the comments endpoint answers, and
SHALL hide the action when it does not. It SHALL NOT offer an action that
fails on click, and SHALL NOT ask again per row.

#### Scenario: The Comments app is disabled
@e2e exclude a server configuration branch; covered by the fileComments unit test with a 404 client

- **GIVEN** an instance whose comments endpoint answers 404
- **WHEN** a folder of five files renders
- **THEN** no row SHALL offer Comments
- **AND** the endpoint SHALL have been asked once, not five times

### Requirement: A failed comment read is not an empty one

A comments panel whose read failed SHALL draw the error and a retry. It
SHALL NOT render the empty state, because a file with nothing said about it
and a service nobody can reach look identical otherwise, and only one of
them means somebody's note is invisible.

#### Scenario: An unreachable comments service shows the error
@e2e exclude a transport failure with no reachable gesture; covered by the CnFileComments unit test with a rejecting client

- **GIVEN** the comments read rejects
- **WHEN** the panel renders
- **THEN** it SHALL show the error and a retry
- **AND** it SHALL NOT show the empty state

### Requirement: Comments are off unless the host asks

The `comments` prop SHALL default to false, and a browser without it SHALL
render exactly what it renders today. The manifest v2 `files` widget config
SHALL accept `comments` as an optional key and SHALL reject nothing it
accepted before.

#### Scenario: An existing host is unchanged on upgrade
@e2e exclude a default-value check over the component contract; covered by the browser unit test

- **GIVEN** a host that passes no `comments` prop
- **WHEN** the browser renders a folder
- **THEN** no row SHALL offer Comments
- **AND** no comments endpoint SHALL be called

### Requirement: The files browser can show its drop state on the list and offer Add files as a button

CnFilesBrowser SHALL accept three Boolean props, all off by default: `uploadButton`, `dropOverlay` and `dropHint`, with translated default labels `uploadButtonLabel` ("Add files"), `dropLabel` ("Drop to add") and `dropHintLabel` ("Or drag files onto this list."). With `uploadButton` a primary button SHALL open the same file picker as the New menu's upload entry, and the New menu SHALL render as secondary. With `dropOverlay`, while a drag that carries files is over the browser, a dashed frame with `dropLabel` centred SHALL cover the browser (decorative, `aria-hidden`), and a polite live region SHALL say `dropLabel`; after a drop it SHALL say how many files were added. A drag that crosses the browser's own children SHALL keep the state; a drag that carries no files SHALL not show it. A drop SHALL upload through the same path as the picker. With `dropHint` a line with `dropHintLabel` SHALL show under the list. CnFilesTab SHALL forward the three props.

#### Scenario: Off by default
- **GIVEN** a files browser with none of the three props
- **WHEN** files are dragged over it
- **THEN** it SHALL show the dashed outline it always had, no overlay, no live region, no button and no hint

#### Scenario: Dragging files onto the list
- **GIVEN** a files browser with `dropOverlay`
- **WHEN** files are dragged over it
- **THEN** the overlay SHALL read "Drop to add" and the live region SHALL say "Drop to add"
- **WHEN** the drag moves over a row and back
- **THEN** the overlay SHALL stay
- **WHEN** two files are dropped
- **THEN** both SHALL be uploaded with the same DAV PUT the picker uses
- **AND** the live region SHALL say "2 files added"

#### Scenario: Add files is a button
- **GIVEN** a files browser with `uploadButton`
- **WHEN** the user activates "Add files"
- **THEN** the file picker SHALL open

### Requirement: A host action can be offered by a field of the file's row

A host row action or side card action MAY declare `visibleIf.row`, a map of row field to the value it must have. The
action SHALL be offered on a file only when every named field of the host's row for that file equals its value
strictly. A file without a row SHALL NOT meet a `row` condition. Side card actions SHALL honour `visibleIf`
(extension, mime and row) as row actions do. An action without `visibleIf` SHALL be offered as before.

#### Scenario: The row allows the action
- **GIVEN** a side card action with `visibleIf: { row: { canChangeAccess: true } }`
- **WHEN** the selected file's row carries `canChangeAccess: true`
- **THEN** the card shows the action

#### Scenario: The row does not allow it
- **WHEN** the selected file's row carries `canChangeAccess: false`, or the string `"true"`, or no row at all
- **THEN** the card does not show the action

#### Scenario: An action without a condition
- **THEN** it is offered on every file, as before

### Requirement: A host may declare the columns of a files browser

`CnFilesBrowser` SHALL accept a `columns` prop, and the manifest v2 `files`
widget config SHALL accept the same key. An entry SHALL be a built-in name
(`name`, `size`, `modified`, `owner`, `type`, `tags`) or an object with
`key`, `label`, `source` (`node`, `attribute`, `row`), `attribute`,
`formatter` and `sortable`. Without `columns` the browser SHALL render
name, size and modified as today.

#### Scenario: Default columns are unchanged

- **GIVEN** a files browser with no `columns`
- **WHEN** it renders a folder
- **THEN** the header shows name, size and modified in that order

#### Scenario: A declared column set replaces the defaults

- **GIVEN** `columns: ["name", { "key": "sender", "source": "row" }, "modified"]`
- **WHEN** it renders
- **THEN** the header shows name, Sender and modified, and no size column

#### Scenario: An unknown built-in name is refused

- **GIVEN** a widget config with `columns: ["name", "colour"]`
- **WHEN** the manifest is validated
- **THEN** validation fails and the message names the widget and `colour`

@e2e exclude schema and validator change, unit-tested via jest, no browser surface.

### Requirement: A column reads from the node, a DAV property or host row data

For `source: node` the cell SHALL show the node property named by `key`.
For `source: attribute` the browser SHALL request the DAV property in its
PROPFIND and show `node.attributes[attribute]`. For `source: row` the cell
SHALL show `rowData[fileid][key]`, where `rowData` is an object or a
function of the listed nodes the browser calls once per folder. Every cell
SHALL render through `CnCellRenderer` with the column's `formatter` and
the node as `row`. A `row` column without row data SHALL render empty.

#### Scenario: The scan verdict comes from a DAV property

- **GIVEN** a column `{ key: "scan", source: "attribute", attribute: "{http://owncloud.org/ns}av-status", formatter: "scanVerdict" }` and a host formatter `scanVerdict`
- **WHEN** the folder lists a file whose PROPFIND answers `av-status = clean`
- **THEN** the PROPFIND carried that property and the cell shows what `scanVerdict("clean")` returns

#### Scenario: Sender comes from the host's projection

- **GIVEN** a column `{ key: "sender", source: "row" }` and `rowData` as a function answering `{ 42: { sender: "Jansen" } }`
- **WHEN** the folder lists file 42
- **THEN** the function was called once with the listed nodes and the cell reads Jansen

#### Scenario: No row data, empty cell

- **GIVEN** the same column and no `rowData`
- **WHEN** it renders
- **THEN** the cell is empty and nothing is thrown

@e2e include Render a files browser with a `row` column and an `attribute` column against a seeded folder; assert the header cells, the PROPFIND body and both cell values.

### Requirement: Sorting and a per-user chooser

A `node` column SHALL sort through the existing `sortBy` with `aria-sort`
on its header. A `row` or `attribute` column with `sortable: true` SHALL
sort on its resolved value within the listed folder. The toolbar SHALL
offer a Columns chooser over the declared columns, stored per user under
a host key; the chooser SHALL hide declared columns and SHALL NOT add
undeclared ones.

#### Scenario: Hiding a column survives a reload

- **GIVEN** three declared columns and a user who unticks Sender
- **WHEN** the page reloads
- **THEN** the header shows the other two and Sender stays listed in the chooser

#### Scenario: Sorting on a row column

- **GIVEN** a `row` column `direction` with `sortable: true` and two files with `inbound` and `outbound`
- **WHEN** the user sorts on it
- **THEN** the rows reorder on that value and the header carries `aria-sort`

@e2e include Tick and untick a column in the chooser, reload, assert the header; click a sortable row column, assert order and `aria-sort`.

### Requirement: The files browser re-reads when the page says files changed

`CnFilesBrowser` SHALL re-read its open folder after a `cn:page:refresh`, `files:node:created`, `files:node:deleted`, `files:node:updated` or `files:node:moved` event, once per burst of events, and SHALL stop listening when it is unmounted.

#### Scenario: A file filed elsewhere on the page appears
- **GIVEN** a case's Files tab listing two files
- **WHEN** a dialog on the page files a third document and signals `cn:page:refresh`
- **THEN** the tab SHALL list three files without a reload

@e2e exclude Asserted in tests/components/CnFilesBrowserHearsThePage.spec.js over the DAV double; the event is the contract between the two surfaces.

### Requirement: A declared row action reads in the user's language

A row action, New-menu entry, bulk action or column label the host declares SHALL be read through the host's `cnTranslate`.

#### Scenario: A Dutch reader opens a file's menu
- **GIVEN** a manifest row action labelled "Document properties", on a Dutch instance
- **WHEN** the handler opens a file's menu
- **THEN** it SHALL read "Documenteigenschappen"

@e2e exclude Asserted in tests/components/CnFilesBrowserHearsThePage.spec.js with an injected translation.

### Requirement: A manifest files widget can feed the browser's columns

CnFilesTab SHALL forward `columns`, `preferenceApp` and `preferenceKey` to CnFilesBrowser. CnFilesTab SHALL take `rowDataUrl` (an app-relative endpoint in which the placeholder objectId in curly braces is replaced by the object id), `rowDataPath` (default empty) and `rowDataKey` (default `fileId`), and SHALL pass CnFilesBrowser a `rowData` function that reads the endpoint once per listing and keys the records by the value of `rowDataKey`. The answer SHALL be read as a list of records, the list at `rowDataPath`, or a list under `items` or `results`; an object that is none of these SHALL be taken as already keyed by file id; a record without a key SHALL be skipped. Without `rowDataUrl` no `rowData` SHALL be passed.

#### Scenario: Sender column from the host's records
- **GIVEN** a files widget with a `source: 'row'` column `senderName` and a `rowDataUrl` answering `{ documents: [{ fileId: 12, senderName: 'Gemeente' }] }` with `rowDataPath: 'documents'`
- **WHEN** the folder lists file 12
- **THEN** the endpoint SHALL be read once
- **AND** file 12's Sender cell SHALL read "Gemeente"

#### Scenario: No endpoint
- **GIVEN** a files widget without `rowDataUrl`
- **THEN** the browser SHALL get no `rowData` and its `row` cells SHALL be empty

### Requirement: A row action can apply to some files only

A host row action SHALL accept `visibleIf` with `extension` (a list of extensions, compared without case, a leading dot allowed) and `mime` (a list of mime types, where one ending in `/` or `/*` matches the family). The action SHALL be offered on a file only when every condition named holds. A row action without `visibleIf` SHALL be offered on every file.

#### Scenario: Read as a message on saved mail only
- **GIVEN** a row action with `visibleIf: { extension: ['eml', 'msg'] }`
- **WHEN** the folder holds `report.pdf` and `Reply.EML`
- **THEN** the action SHALL be in the menu of `Reply.EML`
- **AND** it SHALL NOT be in the menu of `report.pdf`

### Requirement: The browser can select files and run the host's bulk actions

CnFilesBrowser SHALL accept `bulkActions`, declared like row actions. With at least one, every file row (never a folder or a linked row) SHALL carry a checkbox named after the file, the header SHALL carry a select-all checkbox, and while one or more files are selected a bar SHALL show how many and one button per bulk action plus Clear selection. An `open-modal` bulk action SHALL be dispatched with `files` (each `{ fileId, fileName, path }`) and `fileIds` merged into its props; a `handler` bulk action SHALL get the selected nodes appended to its args. The selection SHALL clear after a dispatch and when the browser opens another folder. Without `bulkActions` there SHALL be no checkbox column.

#### Scenario: Mark two documents final
- **GIVEN** a browser with a bulk action Mark as final (`open-modal`)
- **WHEN** the user ticks `a.pdf` and `b.pdf` and activates Mark as final
- **THEN** the modal SHALL be opened with `fileIds` holding both file ids
- **AND** the selection SHALL be empty afterwards

#### Scenario: No bulk actions
- **GIVEN** a browser without `bulkActions`
- **THEN** no row SHALL carry a checkbox

### Requirement: The browser can group and filter files on a declared column

CnFilesBrowser SHALL accept `groupBy` (the key of a declared column) and `facets` (keys of declared columns). With `groupBy`, the files SHALL be listed under a heading row per value, in first-seen order, each heading with the number of files under it; files without a value SHALL come last under `groupEmptyLabel`; folders SHALL stay above the groups. With `facets`, the browser SHALL show, per facet, a toggle chip per value in use among the folder's files (list values counted per entry) with its count; selecting chips SHALL keep the files matching any selected value of a facet and all facets with a selection; Clear filters SHALL drop them; when the filter matches no file the browser SHALL say so. Without either the table SHALL render as before.

#### Scenario: Grouped by document type
- **GIVEN** `groupBy: 'type'` over a row column with values Besluit, Brief, Besluit
- **THEN** a heading "Besluit 2" SHALL precede two files and "Brief 1" one

#### Scenario: Filter on keywords
- **GIVEN** `facets: ['keywords']` and files tagged `[bezwaar]`, `[bezwaar, advies]` and `[]`
- **THEN** the chips SHALL read "bezwaar 2" and "advies 1"
- **WHEN** the user selects "advies"
- **THEN** one file SHALL remain

### Requirement: The files browser can read an OpenRegister object's folder through OpenRegister

CnFilesBrowser SHALL accept a `source` prop. Without it the browser SHALL behave as before, over WebDAV. With a source from `createOpenRegisterSource({ apiBase, register, schema, objectId })` it SHALL list, create folders, upload, rename and delete through OpenRegister's object folder endpoints and download through the object's file endpoint, and SHALL send no WebDAV request. It SHALL NOT offer the Files app's registered actions or New menu entries. It SHALL offer upload, the New menu, the upload button, the drop state, the drop hint, rename and delete only when the listing says the person may change the folder.

#### Scenario: A reader browses a case folder and its subfolder
- **GIVEN** a source on a case the person may read but not update
- **WHEN** the browser lists the folder and the person opens subfolder `Bijlagen`
- **THEN** the rows SHALL be the case folder's files and folders, then the subfolder's files, and the crumbs SHALL read the case title then `Bijlagen`
- **AND** no upload, New menu, drop state, rename or delete SHALL be offered
- @e2e e2e/files-browser-openregister.e2e.js

#### Scenario: A person who may update the case changes the folder
- **GIVEN** a source on a case the person may update
- **WHEN** they create a folder, upload a file, rename a file and delete a file
- **THEN** each SHALL go through the source, and the browser SHALL re-list the folder after each
- @e2e e2e/files-browser-openregister.e2e.js

#### Scenario: A person the case refuses sees no files
- **GIVEN** a source on a case the person may not read
- **WHEN** the browser lists the folder
- **THEN** it SHALL show no rows and say the files cannot be seen
- @e2e e2e/files-browser-openregister.e2e.js

### Requirement: The files tab reads an object's folder through OpenRegister by default

CnFilesTab SHALL accept `source`, `openregister` (default) or `webdav`. With `openregister` it SHALL give the browser a source for its object, root `/`, and the object's title on the root crumb unless `browserRootLabel` is set. When the folder cannot be listed it SHALL show its attachments list. With `webdav` it SHALL resolve the folder over WebDAV as before.

#### Scenario: The tab on a readable case
- **GIVEN** a files tab on a case the person may read
- **WHEN** it opens
- **THEN** it SHALL show the files browser on the case folder with the case title on the root crumb
- @e2e e2e/files-browser-openregister.e2e.js

#### Scenario: The first file on an object without a folder
- **GIVEN** a files tab on an object whose folder does not exist yet, so it shows its attachments list
- **WHEN** a file is uploaded through the tab and stored
- **THEN** it SHALL look for the folder again and show the files browser on it, with the new file listed
- @e2e exclude {needs a running OpenRegister to create the folder; covered by tests/components/CnFilesTabFirstUpload.spec.js, verified live by dossiq tests/e2e/spec-coverage/document-zaakdossier.spec.ts}

#### Scenario: The tab asked for WebDAV
- **GIVEN** a files tab with `source: 'webdav'`
- **WHEN** it opens
- **THEN** it SHALL not call the object folder endpoint
- @e2e exclude {WebDAV needs a Nextcloud session the harness does not have; covered by tests/components/CnFilesBrowserOpenRegisterSource.spec.js}

### Requirement: The bulk bar names what is selected

With `selectionLabel` the bulk bar SHALL read that template, translated by the app, with `{count}` replaced by the number of selected files, and `selectionLabelOne` when one file is selected. With `showClearSelection` false it SHALL leave out Clear selection. Without them it SHALL read "{count} selected" and offer Clear selection, as before.

#### Scenario: Two documents

- **GIVEN** `selectionLabel: "{count} documenten geselecteerd"`
- **WHEN** two files are ticked
- **THEN** the bar reads "2 documenten geselecteerd"

### Requirement: Cards beside the list describe the selected file

With `sideCards` and at least one selected file, the browser SHALL draw beside the list a column, named after the last selected file, with one card per entry: its `title` with `{name}` replaced by the file name, each field that has a value as a label and value read from the row data (`source: "row"`, default) or the node (`source: "node"`), and its `actions`, which SHALL run on that file as row actions do. Without a selection there SHALL be no column.

#### Scenario: Who can see this

- **WHEN** the user ticks Offerte verlichting.pdf last
- **THEN** a card reads "Wie mag dit zien: Offerte verlichting.pdf" with the file's visibility fields and "Uitzondering wijzigen"

### Requirement: A row column can draw its values in tones

A column or card field with `colorMap` SHALL look its value (or, with `colorKey`, that row field) up in the map, ignoring case. With `widget: "badge"` the cell SHALL be a pill in the found tone; otherwise the value SHALL be drawn in the tone's colour. A value with no entry SHALL render as before. A `row` key (of a column, a card field or `colorKey`) MAY be a dotted path into the host's record; a key the record holds as written SHALL win.

#### Scenario: A scan verdict and a restricted level

- **GIVEN** the Scan column `{ widget: "badge", colorMap: { clean: "success", infected: "error" } }` and the visibility column `{ colorKey: "level", colorMap: { restricted: "warning" } }`
- **THEN** a clean file shows a green pill, an infected one a red pill, and a restricted file's visibility text is drawn in the warning colour

### Requirement: The host chooses whether the bar has a New menu

With `newMenu: false` CnFilesBrowser SHALL draw no New menu and SHALL keep the host's `headerActions` buttons and, with
`uploadButton`, the upload button. Without the key it SHALL draw the New menu as before.

#### Scenario: DqZaakDocumenten

- **GIVEN** the case Files tab with `newMenu: false`, `uploadButton: true` and the request-file action in `headerActions`
- **THEN** the bar shows "Vraag een bestand aan een partij" and "Bestanden toevoegen", and no "Nieuw"

### Requirement: The host can put New folder in the bar as a button

With `folderButton: true` CnFilesBrowser SHALL draw a New folder button in the bar that opens the new-folder dialog,
also when `newMenu` is `false`. Without the key it SHALL draw no such button.

#### Scenario: DqZaakDocumenten without the New menu

- **GIVEN** the case Files tab with `newMenu: false` and `folderButton: true`
- **THEN** the bar shows "Nieuwe map", and choosing it asks for the folder's name

### Requirement: The files card can list the files of related records

`CnFilesCard` SHALL accept a `related` prop `{ schema, ids }`. When `ids` names one or more records, the card SHALL list, after the object's own files, the files stored on each of those records of `schema` in the same register, each file once. Opening a related file SHALL behave as opening an own file; with a `viewUrl` the template SHALL be filled with the related record's schema and id. Adding a file SHALL still attach it to the object itself. Without `related`, or with no ids, the card SHALL behave as before.

#### Scenario: An expense claim lists its receipts' images
- **GIVEN** an expense claim whose `receiptIds` name two receipts, each with one image, and a files widget with `props.related` `{ "schema": "Receipt", "ids": "@object.receiptIds" }`
- **WHEN** a user opens the claim's detail page
- **THEN** the files card SHALL list both receipt images

#### Scenario: A record without related ids shows its own files
- **GIVEN** the same widget on a claim without receipts
- **WHEN** a user opens the claim
- **THEN** the card SHALL list the claim's own files and read no other record

@e2e exclude Asserted in tests/components/CnFilesCardRelated.spec.js; the claim page is walked in shillinq tests/e2e/integration-leaves-consume.spec.ts.

### Requirement: The drop state fills the panel and says where the files go

With `dropOverlay` and `dropDetail`, CnFilesBrowser SHALL draw `dropDetail` under `dropLabel` in the drop state, both through the host translate, with `{count}` replaced by the number of files dragged; a line with `{count}` SHALL be left out when the browser does not say the count. The drop state SHALL then fill its panel (at least 320px high), and the live region SHALL say both lines. CnFilesTab SHALL forward `dropLabel` and `dropDetail`. Without `dropDetail` the drop state SHALL render as before.

#### Scenario: Three files onto a case

- **GIVEN** a case's files leaf with `dropLabel: "Laat los om toe te voegen"` and `dropDetail: "{count} bestanden komen bij zaak 2026-0082, als nog te beoordelen document."`
- **WHEN** the reader drags three files onto it
- **THEN** the overlay fills the panel and reads both lines with "3 bestanden"

### Requirement: A host can name the only path a file opens through

`CnFilesCard` and `CnFilesTab` SHALL accept a `viewUrl` template with `{register}`, `{schema}`, `{objectId}` and `{fileId}` placeholders. When it is set, opening a file SHALL open the filled path in a new tab and SHALL NOT open the Viewer, the in-page preview or the Files app. `CnFilesTab` SHALL then show the plain file list without the folder browser, without thumbnails and without the actions that reach the stored file (Office, Download, Details, Show in Files, Copy link). Without a `viewUrl` both behave as before.

#### Scenario: A paper opens through the host's view path
- **GIVEN** an agenda item's Documents leaf with `viewUrl` `/apps/decidiq/api/papers/{schema}/{objectId}/{fileId}/view`
- **WHEN** a member clicks the paper with file id 7
- **THEN** a new tab SHALL open `/apps/decidiq/api/papers/agenda-item/<item id>/7/view`
- **AND** the Viewer SHALL NOT open

#### Scenario: No other way to the stored file
- **GIVEN** the files tab with a `viewUrl`
- **WHEN** it lists the object's files
- **THEN** no folder browser, thumbnail, Office, Download, Details, Show in Files or Copy link SHALL be offered

@e2e exclude Asserted in tests/components/CnFilesViewUrl.spec.js; the host's view path is the consuming app's and is walked there.

### Requirement: The row button follows visibleIf.row and a row field can be tested by a predicate

The files browser's `rowButton` SHALL honour `visibleIf` (extension, mime and row) and `when` as a host row action
does, reading `visibleIf.row` from the host's row for the file. A `visibleIf.row` entry whose value is an object SHALL
be read as a predicate of a form field condition (`equals`, `notEquals`, `in`, `notIn`, `truthy`, `falsy`, `empty`,
`notEmpty`) on that row field; any other value SHALL be compared strictly, as before. A file without a row SHALL NOT
meet a `row` condition. The row button SHALL NOT be drawn on a folder.

#### Scenario: A document under review shows the button
- **GIVEN** a row button with `visibleIf: { row: { reviewVerdict: { notEmpty: true } } }`
- **WHEN** a file's row carries `reviewVerdict: "open"`
- **THEN** the row shows the button

#### Scenario: The case's own draft shows no button
- **GIVEN** the same row button
- **WHEN** a file's row carries no `reviewVerdict`, or the file has no row
- **THEN** the row shows no button

#### Scenario: A plain value is still strict
- **GIVEN** a row action with `visibleIf: { row: { canChangeAccess: true } }`
- **WHEN** the row carries the string `"true"`
- **THEN** the action is not offered

### Requirement: A column can be hidden unless a flag holds

A declared files column with `hidden: { not: <flag> }` (the flag resolved by the host, e.g. `@context.caseType.documentReview.enabled`) SHALL start hidden unless the flag is exactly `true`. It SHALL stay declared, so the Columns chooser lists it and a user's choice decides as before.

#### Scenario: flag not set

- **GIVEN** a column with `hidden: { not: <flag> }` and the flag false
- **WHEN** the browser renders
- **THEN** the column starts hidden and is still listed in the Columns chooser

### Requirement: A selection action can sit in the toolbar

CnFilesBrowser SHALL take `toolbarSelectionActions` (the files widget's `toolbarSelectionActions`), declared as `bulkActions` plus `disabledReason`. Each SHALL be a toolbar button that turns the row checkboxes on, is disabled while no file is ticked with its reason (default "Select files first") as its description, and runs on the ticked files as a bulk action does. With only toolbar selection actions the bulk bar under the toolbar SHALL NOT be drawn.

#### Scenario: no file ticked

- **GIVEN** a toolbar selection action and no ticked file
- **WHEN** the browser renders
- **THEN** the button is disabled with "Select files first" as its description and no bulk bar is drawn

### Requirement: The files browser asks for the Files app's scripts when it mounts

A files browser SHALL emit `cn:files:surfaces-needed` on the Nextcloud event bus when it mounts, with `actions` false
for an OpenRegister `source` listing (whose files still open in the Viewer), so a host can load the Files app's, its
plugins' and the Viewer's scripts only on a page that shows files. When the host emits `cn:files:surfaces-loaded`, every mounted files
browser SHALL read its row actions and its New menu entries again.

#### Scenario: a host that loads the Files scripts on demand
- **GIVEN** a case page whose files browser sits in a tab, and a host that loads the Files scripts on `cn:files:surfaces-needed`
- **WHEN** the tab is opened and the browser mounts
- **THEN** `cn:files:surfaces-needed` is emitted once
- **AND** once the host emits `cn:files:surfaces-loaded`, the rows' menus hold the actions the scripts registered and the New menu its entries

#### Scenario: a host that loads nothing on demand
- **GIVEN** a page that loads the Files scripts with the page, or not at all
- **WHEN** the browser mounts
- **THEN** it reads the actions as before; the emitted event has no listener and changes nothing
