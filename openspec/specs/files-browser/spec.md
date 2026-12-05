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
