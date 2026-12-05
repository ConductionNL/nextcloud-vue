---
status: reviewed
---

# CnIndexPage

## Purpose

CnIndexPage is the top-level, schema-driven index page component that assembles sub-components (CnPageHeader, CnActionsBar, CnDataTable, CnCardGrid, CnPagination, CnRowActions, CnMassActionBar, and all 7 dialog components) into a single zero-config page for listing, selecting, and managing objects. It serves as the primary entry point for all CRUD-oriented list views across Conduction apps (OpenRegister, Pipelinq, Dossiq, etc.), eliminating boilerplate by providing built-in pagination, sorting pass-through, dual view modes, three-level dialog overrides, mass actions, and optional store integration. When paired with the `useListView` composable, a consumer can render a fully functional index page with as few as 3 props.

**File**: `src/components/CnIndexPage/CnIndexPage.vue`

---

## Requirements

### Requirement: Schema-Driven Column Generation

CnIndexPage SHALL auto-generate table columns from the provided `schema` object via the `columnsFromSchema()` utility when no explicit `columns` prop is given. When explicit `columns` are provided, they SHALL take precedence over schema-derived columns. Column visibility SHALL be controllable via `excludeColumns`, `includeColumns`, and `columnOverrides` props.

#### Scenario: Auto-generate columns from schema

- **GIVEN** a `schema` with properties `title` (string), `status` (string, enum), `created` (string, format: date-time)
- **AND** no explicit `columns` prop is provided
- **WHEN** CnIndexPage renders in table view
- **THEN** CnDataTable MUST receive schema-derived columns via `columnsFromSchema()`
- **AND** column labels MUST come from `prop.title` or humanized key
- **AND** columns MUST be sorted by `prop.order` (ascending)

#### Scenario: Explicit columns override schema

- **GIVEN** a `schema` is provided AND a `columns` array `[{ key: 'title', label: 'Name', sortable: true }]` is provided
- **WHEN** CnIndexPage renders
- **THEN** CnDataTable MUST use the explicit `columns` array, NOT schema-derived columns

#### Scenario: Column filtering via excludeColumns

- **GIVEN** `excludeColumns=['id', 'uuid']` and a schema with properties `id`, `title`, `uuid`, `status`
- **WHEN** CnIndexPage renders
- **THEN** columns for `id` and `uuid` MUST NOT appear in CnDataTable
- **AND** `excludeColumns` MUST be passed through to CnDataTable

#### Scenario: Column whitelisting via includeColumns

- **GIVEN** `includeColumns=['title', 'status']` and a schema with properties `id`, `title`, `status`, `created`, `updated`
- **WHEN** CnIndexPage renders
- **THEN** only `title` and `status` columns MUST appear in CnDataTable

#### Scenario: Per-column overrides

- **GIVEN** `columnOverrides={ status: { label: 'State', width: '200px' } }`
- **WHEN** CnIndexPage renders
- **THEN** the `status` column label MUST be "State" and its width MUST be "200px"
- **AND** `columnOverrides` MUST be passed through to CnDataTable

**Cross-reference:** REQ-SU-001 (columnsFromSchema) in `schema-utilities/spec.md`

---

### Requirement: Table and Card View Toggle

CnIndexPage SHALL support three view modes (`table`, `cards`, and the opt-in `map`)
controlled by the `viewMode` prop, with a toggle rendered inside CnActionsBar when
`showViewToggle` is true. The `viewMode` validator MUST accept `'table' | 'cards' | 'map'`
and MUST default to `'table'`. The `map` segment is offered only when the page opts in
(see the `index-page-map-view` capability); when a page does not opt in, the toggle shows
only the `table` and `cards` segments and behaves exactly as before. New optional props
`mapLabel` and `mapIcon` (both defaulting to empty, falling back to a built-in label/icon)
customise the map segment. Switching views MUST preserve selection state.

#### Scenario: Default table view

- **GIVEN** `viewMode='table'` (default)
- **WHEN** CnIndexPage renders
- **THEN** CnDataTable MUST render with rows from `objects` prop
- **AND** CnCardGrid MUST NOT render
- **AND** CnMapWidget MUST NOT render

#### Scenario: Card view

- **GIVEN** `viewMode='cards'`
- **WHEN** CnIndexPage renders
- **THEN** CnCardGrid MUST render with objects
- **AND** CnDataTable MUST NOT render
- **AND** each card MUST be overridable via `#card="{ object, selected }"` scoped slot

#### Scenario: Toggling view mode via UI

- **GIVEN** `showViewToggle=true` (default)
- **WHEN** the user clicks a view toggle segment in CnActionsBar
- **THEN** `currentViewMode` MUST switch to the selected mode
- **AND** `@view-mode-change(mode)` MUST emit with the new mode string (`'table'`, `'cards'`, or `'map'`)

#### Scenario: Map segment appears only when opted in

- **GIVEN** `showViewToggle=true` and the page has NOT opted into map view
- **WHEN** CnIndexPage renders the toggle
- **THEN** only the `table` and `cards` segments MUST appear
- **AND** the toggle MUST render and behave identically to the pre-map two-segment control

#### Scenario: Selection preserved across view switch

- **GIVEN** rows with IDs `['1', '3']` are selected in table view
- **WHEN** the user switches to card view or map view
- **THEN** `internalSelectedIds` MUST still contain `['1', '3']`
- **AND** the corresponding cards MUST appear selected when switched back

#### Scenario: View toggle hidden

- **GIVEN** `showViewToggle=false`
- **WHEN** CnIndexPage renders
- **THEN** no view toggle MUST appear in CnActionsBar

**Cross-reference:** REQ-DD-001 (CnDataTable), REQ-DD-002 (CnCardGrid) in `data-display/spec.md`; `index-page-map-view/spec.md` (map mode)

### Requirement: Pagination via CnPagination

CnIndexPage SHALL render CnPagination when the `pagination` prop is provided and has more than one page. Pagination events MUST be re-emitted to the parent for server-side handling.

#### Scenario: Pagination renders when multi-page

- **GIVEN** `pagination={ page: 1, pages: 5, total: 98, limit: 20 }`
- **WHEN** CnIndexPage renders
- **THEN** CnPagination MUST render below the table/card area
- **AND** it MUST receive `currentPage=1`, `totalPages=5`, `totalItems=98`, `currentPageSize=20`

#### Scenario: Pagination hidden for single page

- **GIVEN** `pagination={ page: 1, pages: 1, total: 15, limit: 20 }`
- **WHEN** CnIndexPage renders
- **THEN** CnPagination MUST NOT render (condition: `pagination.pages > 1`)

#### Scenario: Page change event pass-through

- **WHEN** CnPagination emits `@page-changed(3)`
- **THEN** CnIndexPage MUST re-emit `@page-changed(3)` to the parent

#### Scenario: Page size change event pass-through

- **WHEN** CnPagination emits `@page-size-changed(50)`
- **THEN** CnIndexPage MUST re-emit `@page-size-changed(50)` to the parent

#### Scenario: No pagination prop

- **GIVEN** `pagination` is null
- **WHEN** CnIndexPage renders
- **THEN** CnPagination MUST NOT render

**Cross-reference:** REQ-DD-004 (CnPagination) in `data-display/spec.md`

---

### Requirement: Mass Actions

CnIndexPage SHALL provide mass action buttons (Delete, Copy, Export, Import) via CnActionsBar when items are selected. Each mass action MUST open its corresponding dialog component and emit a dedicated event on confirmation. Mass action visibility SHALL be individually controllable via boolean props.

#### Scenario: Mass delete flow

- **GIVEN** items with IDs `['1', '2', '3']` are selected AND `showMassDelete=true` (default)
- **WHEN** the user clicks Mass Delete in CnActionsBar
- **THEN** CnMassDeleteDialog MUST open with `items` set to the full selected objects (resolved from `objects` via `rowKey`)
- **AND** on confirmation, `@mass-delete(['1', '2', '3'])` MUST emit

#### Scenario: Mass copy flow

- **GIVEN** items are selected AND `showMassCopy=true` (default)
- **WHEN** the user clicks Mass Copy
- **THEN** CnMassCopyDialog MUST open with `items` set to the selected objects
- **AND** on confirmation, `@mass-copy(payload)` MUST emit where payload includes IDs and naming pattern

#### Scenario: Mass export flow

- **GIVEN** `showMassExport=true` (default) AND `exportFormats=[{ id: 'excel', label: 'Excel (.xlsx)' }, { id: 'csv', label: 'CSV (.csv)' }]` (default)
- **WHEN** the user clicks Mass Export
- **THEN** CnMassExportDialog MUST open with the configured `formats`
- **AND** on confirmation, `@mass-export(payload)` MUST emit with `{ ids, format }`

#### Scenario: Mass import flow

- **GIVEN** `showMassImport=true` (default)
- **WHEN** the user clicks Mass Import
- **THEN** CnMassImportDialog MUST open with `options` from the `importOptions` prop
- **AND** the `#import-fields` slot MUST be passed through if provided
- **AND** on confirmation, `@mass-import(payload)` MUST emit

#### Scenario: Disabling individual mass actions

- **GIVEN** `showMassDelete=false` AND `showMassExport=false`
- **WHEN** items are selected
- **THEN** the Mass Delete and Mass Export buttons MUST NOT appear in CnActionsBar
- **AND** Mass Copy and Mass Import buttons MUST still appear (if their respective show props are true)

**Cross-reference:** REQ-DG-005 through REQ-DG-008 in `dialog-system/spec.md`

---

### Requirement: Single-Object Dialogs (Form, Delete, Copy)

CnIndexPage SHALL provide built-in single-object dialogs for create/edit (CnFormDialog or CnAdvancedFormDialog), delete (CnDeleteDialog), and copy (CnCopyDialog). Each dialog follows the two-phase confirm-then-result pattern. The Add button SHALL open the form dialog in create mode; row actions SHALL open dialogs in the appropriate mode.

#### Scenario: Edit action opens form dialog

- **GIVEN** `showEditAction=true` (default)
- **WHEN** the user clicks the Edit row action on a row `{ id: '123', title: 'Foo' }`
- **THEN** CnFormDialog MUST open in edit mode with `item` set to the row data
- **AND** on confirmation, `@edit(formData)` MUST emit with the form data including `id`

#### Scenario: Delete action opens delete dialog

- **GIVEN** `showDeleteAction=true` (default)
- **WHEN** the user clicks the Delete row action on a row `{ id: '123', title: 'Foo' }`
- **THEN** CnDeleteDialog MUST open with `item` set to the row
- **AND** the item name MUST be resolved using `massActionNameField` prop (default: `'title'`)
- **AND** on confirmation, `@delete('123')` MUST emit with the item ID

#### Scenario: Copy action opens copy dialog

- **GIVEN** `showCopyAction=true` (default)
- **WHEN** the user clicks the Copy row action on a row
- **THEN** CnCopyDialog MUST open with `item` set to the row
- **AND** on confirmation, `@copy({ id, newName })` MUST emit

#### Scenario: Add button opens form dialog in create mode

- **GIVEN** NO `@add` listener is attached AND `showFormDialog=true` (default)
- **WHEN** the user clicks the Add button in CnActionsBar
- **THEN** CnFormDialog MUST open with `item=null` (create mode)
- **AND** the dialog title MUST default to "Create {schema.title}"
- **AND** on confirmation, `@create(formData)` MUST emit

#### Scenario: Add button backward compatibility

- **GIVEN** an `@add` listener IS attached to CnIndexPage
- **WHEN** the user clicks the Add button
- **THEN** `@add` MUST emit (the form dialog MUST NOT open)
- **AND** the consumer is responsible for their own creation flow (e.g., Dossiq CaseList navigates to a custom CaseCreateDialog)

#### Scenario: Advanced form dialog mode

- **GIVEN** `useAdvancedFormDialog=true`
- **WHEN** the Add or Edit action triggers the form dialog
- **THEN** CnAdvancedFormDialog MUST render instead of CnFormDialog
- **AND** it MUST receive the same props: `schema`, `item`, `excludeFields`, `includeFields`, `fieldOverrides`, `massActionNameField`

**Cross-reference:** REQ-DG-001 through REQ-DG-004 in `dialog-system/spec.md`

---

### Requirement: Three-Level Dialog Slot Override System

CnIndexPage SHALL allow consumer apps to override dialogs at three levels of granularity: full dialog replacement, form content replacement, and per-field replacement. This enables progressive customization without forking the component.

#### Scenario: Full form dialog replacement

- **GIVEN** the parent provides `#form-dialog="{ item, schema, close }"`
- **WHEN** the form dialog would normally open
- **THEN** the built-in CnFormDialog MUST be entirely replaced by the slot content
- **AND** the slot MUST receive `item` (null for create, object for edit), `schema`, and `close` function

#### Scenario: Full delete dialog replacement

- **GIVEN** the parent provides `#delete-dialog="{ item, close }"`
- **WHEN** the delete dialog would normally open
- **THEN** the built-in CnDeleteDialog MUST be entirely replaced by the slot content

#### Scenario: Full copy dialog replacement

- **GIVEN** the parent provides `#copy-dialog="{ item, close }"`
- **WHEN** the copy dialog would normally open
- **THEN** the built-in CnCopyDialog MUST be entirely replaced by the slot content

#### Scenario: Form content override (Level 2)

- **GIVEN** the parent provides `#form-fields="{ fields, formData, errors, updateField }"`
- **WHEN** the form dialog opens
- **THEN** the auto-generated form fields inside CnFormDialog MUST be replaced by the slot content
- **BUT** the dialog shell (title bar, confirm/cancel buttons, result phase display) MUST remain
- **AND** the slot MUST receive the scoped data: `fields`, `formData`, `errors`, and `updateField` function
- **AND** this is the pattern used by OpenRegister's RegistersIndex for custom form fields

#### Scenario: Per-field override (Level 3)

- **GIVEN** the parent provides `#field-status="{ field, value, error, updateField }"`
- **WHEN** the form dialog renders
- **THEN** only the `status` field MUST be replaced by the slot content
- **AND** all other fields MUST render with the default auto-generated widgets

---

### Requirement: Built-In Row Actions

CnIndexPage SHALL auto-generate row actions (View, Edit, Copy, Delete) based on `show*Action` props and listener detection. App-provided `actions` SHALL appear before built-in actions. Row actions MUST be rendered via CnRowActions in both table and card views.

#### Scenario: Default row actions

- **GIVEN** `showEditAction=true`, `showCopyAction=true`, `showDeleteAction=true` (all defaults)
- **AND** a `@row-click` listener is attached
- **WHEN** CnIndexPage renders row actions
- **THEN** `mergedActions` MUST contain, in order: any app-provided `actions`, then View, Edit, Copy, Delete
- **AND** View icon MUST be the schema icon (from ICON_MAP) or Eye fallback
- **AND** Edit icon MUST be Pencil
- **AND** Copy icon MUST be ContentCopy
- **AND** Delete icon MUST be TrashCanOutline with `destructive: true`

#### Scenario: View action appears only with row-click listener

- **GIVEN** NO `@row-click` listener is attached
- **WHEN** CnIndexPage computes `defaultActions`
- **THEN** the View action MUST NOT be included
- **AND** only Edit, Copy, Delete actions MUST appear (if their show props are true)

#### Scenario: Disabling individual row actions

- **GIVEN** `showEditAction=false` AND `showDeleteAction=false`
- **WHEN** CnIndexPage renders row actions
- **THEN** only the Copy action (and View, if `@row-click` is attached) MUST appear

#### Scenario: Custom row actions slot

- **GIVEN** the parent provides `#row-actions="{ row }"`
- **WHEN** row actions render
- **THEN** the built-in CnRowActions MUST be entirely replaced by the slot content
- **AND** this is the pattern used by OpenRegister's RegistersIndex for custom actions (Publish, Import, View API Documentation, etc.)

#### Scenario: App-provided actions array

- **GIVEN** `actions=[{ label: 'Archive', icon: ArchiveIcon, handler: (row) => archive(row) }]`
- **WHEN** CnIndexPage renders row actions
- **THEN** "Archive" MUST appear before the built-in View, Edit, Copy, Delete actions

**Cross-reference:** CnRowActions in `data-display/spec.md`

---

### Requirement: Search and Sort Integration

CnIndexPage SHALL pass through sort events from CnDataTable to the parent. Column sorting MUST be handled server-side; CnIndexPage does not sort data internally.

#### Scenario: Sort event pass-through

- **GIVEN** a sortable column `title` exists in CnDataTable
- **WHEN** the user clicks the `title` column header
- **THEN** CnDataTable emits `@sort({ key: 'title', order: 'asc' })`
- **AND** CnIndexPage MUST re-emit `@sort({ key: 'title', order: 'asc' })` to the parent

#### Scenario: Controlled sort state

- **GIVEN** `sortKey='created'` and `sortOrder='desc'`
- **WHEN** CnIndexPage renders
- **THEN** CnDataTable MUST receive `sortKey='created'` and `sortOrder='desc'`
- **AND** the sort indicator on the `created` column MUST show descending

#### Scenario: Sort state via useListView composable

- **GIVEN** a consumer uses `useListView('client', { defaultSort: { key: 'deadline', order: 'asc' } })`
- **WHEN** the component mounts
- **THEN** CnIndexPage receives `sortKey='deadline'` and `sortOrder='asc'` from the composable
- **AND** the composable's `onSort` handler is wired to `@sort`

**Cross-reference:** REQ-DD-001 (sorting) in `data-display/spec.md`, `use-list-view/spec.md`

---

### Requirement: Empty State

CnIndexPage SHALL display an empty state when `objects` is an empty array and `loading` is false. The empty state MUST be overridable via the `#empty` slot.

#### Scenario: Default empty state

- **GIVEN** `objects=[]` AND `loading=false`
- **WHEN** CnIndexPage renders
- **THEN** NcEmptyContent MUST render with the `emptyText` prop (default: "No items found")
- **AND** the icon MUST be the resolved schema icon (via CnIcon) or DatabaseSearch fallback
- **AND** CnDataTable/CnCardGrid MUST NOT render

#### Scenario: Custom empty state via slot

- **GIVEN** the parent provides `#empty`
- **AND** `objects=[]` AND `loading=false`
- **WHEN** CnIndexPage renders
- **THEN** the custom slot content MUST render instead of the default NcEmptyContent

#### Scenario: Custom empty text

- **GIVEN** `emptyText='No registers found'`
- **AND** `objects=[]`
- **WHEN** CnIndexPage renders
- **THEN** NcEmptyContent MUST show "No registers found"

---

### Requirement: Loading State

CnIndexPage SHALL display a loading indicator when the `loading` prop is true, and MUST hide the data table/card grid and empty state during loading.

#### Scenario: Loading indicator shown

- **GIVEN** `loading=true`
- **WHEN** CnIndexPage renders
- **THEN** NcLoadingIcon (size 32) MUST render inside `.cn-index-page__loading`
- **AND** CnDataTable, CnCardGrid, and the empty state MUST NOT render

#### Scenario: Loading clears when data arrives

- **GIVEN** `loading` transitions from `true` to `false`
- **AND** `objects` now contains items
- **WHEN** CnIndexPage re-renders
- **THEN** the loading indicator MUST disappear
- **AND** CnDataTable (or CnCardGrid) MUST render with the new data

#### Scenario: Loading with empty result

- **GIVEN** `loading` transitions from `true` to `false`
- **AND** `objects=[]`
- **WHEN** CnIndexPage re-renders
- **THEN** the loading indicator MUST disappear
- **AND** the empty state MUST render

---

### Requirement: Row Selection

CnIndexPage SHALL support row/card selection via checkboxes when `selectable` is true. Selection state MUST be maintained internally and synced with the parent via the `selectedIds` prop and `@select` event.

#### Scenario: Selecting a row

- **GIVEN** `selectable=true` (default)
- **WHEN** the user checks a row checkbox in CnDataTable
- **THEN** CnDataTable emits `@select(ids)` with updated selection
- **AND** CnIndexPage MUST update `internalSelectedIds`
- **AND** CnIndexPage MUST re-emit `@select(ids)` to the parent

#### Scenario: External selection sync

- **GIVEN** the parent sets `selectedIds=['1', '3']`
- **WHEN** CnIndexPage re-renders
- **THEN** `internalSelectedIds` MUST update to `['1', '3']` (via watcher)
- **AND** rows 1 and 3 MUST appear selected in CnDataTable

#### Scenario: Selection enables mass actions

- **GIVEN** `internalSelectedIds` is not empty
- **WHEN** CnActionsBar renders
- **THEN** mass action buttons (Delete, Copy, Export, Import) MUST become visible (based on their show props)
- **AND** `selectedObjects` computed MUST resolve the full objects from `objects` for mass dialog props

#### Scenario: Disabling selection

- **GIVEN** `selectable=false`
- **WHEN** CnIndexPage renders
- **THEN** row checkboxes MUST NOT appear in CnDataTable
- **AND** card checkboxes MUST NOT appear in CnCardGrid
- **AND** mass action buttons MUST NOT appear

---

### Requirement: Actions Bar and Add Button

CnIndexPage SHALL render CnActionsBar with a primary Add button, optional action items, and a Refresh action. The Add button label and icon SHALL be derived from the schema or overridable via props.

#### Scenario: Add button with schema-derived label

- **GIVEN** `schema={ title: 'Register' }` AND no `addLabel` prop
- **WHEN** CnIndexPage renders
- **THEN** the Add button label MUST be "Add Register" (computed via `resolvedAddLabel`)
- **AND** the Add button icon MUST be the schema icon (via `resolvedIcon`)

#### Scenario: Custom add label

- **GIVEN** `addLabel='Create New Client'`
- **WHEN** CnIndexPage renders
- **THEN** the Add button MUST display "Create New Client"

#### Scenario: Refresh action

- **WHEN** the user clicks Refresh in the CnActionsBar overflow menu
- **THEN** `@refresh` MUST emit to the parent

#### Scenario: Extra action items via slot

- **GIVEN** the parent provides `#action-items`
- **WHEN** CnActionsBar renders
- **THEN** the slot content MUST appear as additional NcActionButton items in the overflow menu
- **AND** this is the pattern used by OpenRegister to add Import, View APIs, and Warmup Names Cache actions

#### Scenario: Extra header actions via slot

- **GIVEN** the parent provides `#header-actions`
- **WHEN** CnActionsBar renders
- **THEN** the slot content MUST appear in the header actions area

#### Scenario: Custom mass action buttons via slot

- **GIVEN** the parent provides `#mass-actions="{ count, selectedIds }"`
- **WHEN** items are selected
- **THEN** the slot content MUST render alongside (or instead of) the default mass action buttons

---

### Requirement: Public Ref Methods for Dialog Results

CnIndexPage SHALL expose public methods via `$refs` that allow parents to forward API operation results to the appropriate dialog. Each method MUST delegate to the underlying dialog component's `setResult()` method.

#### Scenario: Setting form dialog result (success)

- **GIVEN** a form dialog is open and the parent has handled the `@create` or `@edit` event
- **WHEN** the parent calls `this.$refs.indexPage.setFormResult({ success: true })`
- **THEN** the form dialog MUST show a success NcNoteCard
- **AND** the dialog MUST auto-close after the configured timeout

#### Scenario: Setting form dialog result (error)

- **GIVEN** a form dialog is open
- **WHEN** the parent calls `this.$refs.indexPage.setFormResult({ error: 'Title already exists' })`
- **THEN** the form dialog MUST show an error NcNoteCard with the message
- **AND** the dialog MUST NOT auto-close

#### Scenario: All result setter methods

- **THEN** CnIndexPage MUST expose ALL of the following public methods:
  - `setFormResult(resultData)` -- forwards to CnFormDialog/CnAdvancedFormDialog
  - `setSingleDeleteResult(resultData)` -- forwards to CnDeleteDialog
  - `setSingleCopyResult(resultData)` -- forwards to CnCopyDialog
  - `setMassDeleteResult(resultData)` -- forwards to CnMassDeleteDialog
  - `setMassCopyResult(resultData)` -- forwards to CnMassCopyDialog
  - `setExportResult(resultData)` -- forwards to CnMassExportDialog
  - `setImportResult(resultData)` -- forwards to CnMassImportDialog

#### Scenario: Programmatic dialog open

- **WHEN** the parent calls `this.$refs.indexPage.openFormDialog(null)`
- **THEN** the form dialog MUST open in create mode (`editItem=null`)
- **WHEN** the parent calls `this.$refs.indexPage.openFormDialog(row)`
- **THEN** the form dialog MUST open in edit mode (`editItem=row`)
- **AND** this is the pattern used by OpenRegister's RegistersIndex for the Edit action in custom row actions

#### Scenario: Deprecated aliases

- **THEN** `setDeleteResult()` MUST delegate to `setMassDeleteResult()` (deprecated)
- **AND** `setCopyResult()` MUST delegate to `setMassCopyResult()` (deprecated)

**Cross-reference:** REQ-DG-001 (two-phase pattern) in `dialog-system/spec.md`

---

### Requirement: Schema and Field Pass-Through

CnIndexPage SHALL pass schema-related configuration props through to both CnDataTable (column config) and CnFormDialog (field config), ensuring the same schema drives both the table display and the create/edit form.

#### Scenario: Column configuration pass-through

- **GIVEN** `excludeColumns=['id']`, `includeColumns=['title', 'status']`, `columnOverrides={ title: { width: '300px' } }`
- **WHEN** CnDataTable renders
- **THEN** it MUST receive `excludeColumns`, `includeColumns`, and `columnOverrides` as props

#### Scenario: Field configuration pass-through

- **GIVEN** `excludeFields=['id', 'uuid']`, `includeFields=['title', 'description', 'status']`, `fieldOverrides={ status: { widget: 'select' } }`
- **WHEN** the form dialog opens
- **THEN** CnFormDialog MUST receive `excludeFields`, `includeFields`, and `fieldOverrides` as props
- **AND** these MUST filter and customize the fields generated by `fieldsFromSchema()`

#### Scenario: Name field for dialogs

- **GIVEN** `massActionNameField='name'`
- **WHEN** any dialog opens (Delete, Copy, Form, or mass variants)
- **THEN** the dialog MUST use `name` as the property to display the item's name
- **AND** fallback resolution MUST follow: item[nameField] -> item.name -> item.title -> item.id

**Cross-reference:** REQ-SU-001, REQ-SU-002 in `schema-utilities/spec.md`

---

### Requirement: Custom Column Cell Rendering

CnIndexPage SHALL pass through `#column-{key}` scoped slots from the parent to CnDataTable, allowing consumers to override how individual column cells are rendered without replacing the entire table.

#### Scenario: Custom column slot pass-through

- **GIVEN** the parent provides `#column-title="{ row, value }"`
- **WHEN** CnDataTable renders
- **THEN** the `title` column cells MUST render the custom slot content instead of the default CnCellRenderer
- **AND** the slot MUST receive `row` (full row object) and `value` (cell value)

#### Scenario: Multiple custom columns

- **GIVEN** the parent provides `#column-title`, `#column-schemas`, `#column-created`, `#column-updated`
- **WHEN** CnDataTable renders
- **THEN** all four columns MUST use their respective custom slot content
- **AND** other columns MUST render with the default CnCellRenderer
- **AND** this is the pattern used by OpenRegister's RegistersIndex (custom title with managed badge, schemas count, date formatting)

#### Scenario: Custom column in card view

- **GIVEN** `viewMode='cards'`
- **WHEN** the parent provides `#column-status`
- **THEN** column slots MUST NOT affect card rendering (they are table-specific)
- **AND** card customization MUST use the `#card` slot instead

#### Scenario: Slot detection via slotColumns computed

- **GIVEN** the parent provides slots `#column-title` and `#column-status`
- **WHEN** CnIndexPage computes `slotColumns`
- **THEN** it MUST return `['title', 'status']` (extracted from `$scopedSlots` keys starting with `column-`)

---

### Requirement: Store Integration

CnIndexPage SHALL optionally integrate with a Pinia store (via `store` and `objectType` props) to automatically save form data on create/edit confirmation, bypassing the need for parent event handling.

#### Scenario: Store-based save on create

- **GIVEN** `store` is a Pinia store instance AND `objectType='1-2'` (register-schema slug)
- **WHEN** the user confirms the form dialog with new data
- **THEN** CnIndexPage MUST call `store.saveObject(objectType, formData)`
- **AND** on success, MUST call `setFormResult({ success: true })` and emit `@create(savedObject)`
- **AND** the form dialog MUST show success and auto-close

#### Scenario: Store-based save on edit

- **GIVEN** `store` and `objectType` are set AND `editItem` is not null
- **WHEN** the user confirms the form dialog
- **THEN** CnIndexPage MUST call `store.saveObject(objectType, formData)`
- **AND** on success, emit `@edit(savedObject)`

#### Scenario: Store save error

- **GIVEN** `store.saveObject()` returns falsy
- **WHEN** the save completes
- **THEN** CnIndexPage MUST call `store.getError(objectType)` to get the error message
- **AND** MUST call `setFormResult({ error: message })` to show the error in the dialog

#### Scenario: Missing objectType warning

- **GIVEN** `store` is set BUT `objectType` is empty
- **WHEN** the form dialog confirms
- **THEN** a `console.warn` MUST fire: "[CnIndexPage] store prop is set but objectType is missing. Cannot save to store."
- **AND** the save MUST NOT proceed

#### Scenario: No store (default behavior)

- **GIVEN** `store` is null (default)
- **WHEN** the form dialog confirms
- **THEN** `@edit(formData)` or `@create(formData)` MUST emit as normal (no store interaction)
- **AND** the parent is responsible for calling `setFormResult()` after their API call

**Cross-reference:** `store/spec.md` (useObjectStore)

---

### Requirement: Responsive Layout

CnIndexPage SHALL use a flex column layout that fills available height, with scrollable content area and fixed pagination position.

#### Scenario: Full-height layout

- **GIVEN** CnIndexPage renders inside NcAppContent
- **THEN** `.cn-index-page` MUST use `display: flex; flex-direction: column; height: 100%`
- **AND** `.cn-index-page__body` MUST use `flex: 1; min-height: 0` to allow scrolling
- **AND** `.cn-index-page__main` MUST use `overflow-y: auto` for scrollable content

#### Scenario: Page header visibility

- **GIVEN** `showTitle=false` (default)
- **WHEN** CnIndexPage renders
- **THEN** CnPageHeader MUST NOT render (title shown in sidebar instead)
- **WHEN** `showTitle=true`
- **THEN** CnPageHeader MUST render with `title`, `description`, and `resolvedIcon`

#### Scenario: Row class function

- **GIVEN** `rowClass` is a function `(row) => row.overdue ? 'row--overdue' : ''`
- **WHEN** CnDataTable renders
- **THEN** `rowClass` MUST be passed through to CnDataTable for per-row CSS class application
- **AND** this is the pattern used by both OpenRegister (managed badge borders) and Dossiq (overdue case borders)

---

### Requirement: Icon Resolution

CnIndexPage SHALL resolve icons from the schema or explicit `icon` prop, using the ICON_MAP from CnIcon to map icon name strings to Vue component references.

#### Scenario: Schema icon resolution

- **GIVEN** `schema={ icon: 'database' }` AND no explicit `icon` prop
- **WHEN** CnIndexPage computes `resolvedIcon`
- **THEN** it MUST return `'database'`
- **AND** `schemaIconComponent` MUST resolve via `ICON_MAP['database']`

#### Scenario: Explicit icon overrides schema

- **GIVEN** `icon='folder'` AND `schema={ icon: 'database' }`
- **WHEN** CnIndexPage computes `resolvedIcon`
- **THEN** it MUST return `'folder'` (explicit prop takes precedence)

#### Scenario: Icon fallback

- **GIVEN** no `icon` prop AND `schema` has no `icon` property
- **WHEN** CnIndexPage computes `resolvedIcon`
- **THEN** it MUST return `''` (empty string)
- **AND** `schemaIconComponent` MUST fall back to the Eye icon component

#### Scenario: Icon usage across component

- **THEN** `resolvedIcon` MUST be used in:
  - CnPageHeader (page icon)
  - CnActionsBar Add button (button icon)
  - Empty state NcEmptyContent (empty state icon, with DatabaseSearch fallback)
  - View row action (action icon)

---

### Requirement: The selection strip changes one field on every selected row

When a page declares `config.bulkEdit.fields`, `CnIndexPage` SHALL offer
a Change a field action in the selection strip. The action SHALL open a
dialog listing only the declared fields, SHALL render the chosen field
with the widget `CnFormDialog` uses for that property, and SHALL send one
value for all selected rows. An empty input SHALL NOT be sent unless the
user chose to clear the field. A page without `bulkEdit` SHALL NOT show
the action.

#### Scenario: A clerk moves forty publications to a new theme

- GIVEN the Publications page declares `bulkEdit.fields: ["theme"]`
- AND a clerk has selected 40 publications
- WHEN she chooses Change a field, picks Theme, selects "Wonen" and confirms the preview
- THEN all 40 publications carry the theme "Wonen"
- AND the outcome panel reports 40 applied

#### Scenario: An undeclared field is not offered

- GIVEN a page declaring `bulkEdit.fields: ["status"]`
- WHEN the user opens Change a field
- THEN only Status is offered

#### Scenario: A page that did not ask shows nothing new

- GIVEN a page without `bulkEdit` and without `bulkTransitions`
- WHEN rows are selected
- THEN the strip shows the same actions as before this change

### Requirement: The selection strip runs one lifecycle step on every selected row

When a page declares `config.bulkTransitions: true`, `CnIndexPage` SHALL
offer a Run a step action listing the lifecycle actions OpenRegister
reports as available on at least one selected row, each with the number
of selected rows that allow it. A row on which the action is absent or
blocked SHALL be reported as skipped with OpenRegister's description,
never as applied.

#### Scenario: A clerk withdraws a mixed selection

- GIVEN 12 selected publications, 10 published and 2 already withdrawn
- WHEN the clerk chooses Run a step and picks Withdraw
- THEN the preview says 10 will be withdrawn and 2 are skipped, naming the reason
- AND after confirming, the 10 are withdrawn and the 2 are unchanged

### Requirement: A bulk act is previewed and committed as one OpenRegister job

Both actions SHALL create an OpenRegister bulk job
(`POST /apps/openregister/api/bulk-jobs`) with the selection and the
parameters, SHALL show the preview counts and reasons before anything is
written, and SHALL write only after the user commits. The library SHALL
NOT loop per-row saves or transitions in the browser for these actions.
An action whose id `GET /apps/openregister/api/bulk-actions` does not
list SHALL NOT be offered.

#### Scenario: Nothing is written before the commit

- GIVEN a clerk who opened Change a field on 5 rows and saw the preview
- WHEN she closes the dialog without committing
- THEN none of the 5 rows has changed

#### Scenario: An instance without the action hides it

- GIVEN an OpenRegister whose `/api/bulk-actions` does not list `set-field`
- AND a page declaring `bulkEdit.fields`
- WHEN rows are selected
- THEN Change a field is not shown

### Requirement: One outcome panel renders every bulk job

`CnBulkJobProgress` SHALL render a bulk job envelope with its applied,
skipped and refused counts, progress while the job runs, and the per-row
outcome with its reason and a link to the row. A row refused for access
SHALL show as refused, not as skipped.

#### Scenario: A refused row is named

- GIVEN a committed job in which one row was refused because the user may not write it
- WHEN the outcome panel renders
- THEN that row is listed as refused with the server's reason and a link to it

### Requirement: Select all matching hands the query to the bulk job

When every row of the visible page is selected and the list's total is
larger than the page, `CnIndexPage` SHALL offer "Select all N matching" in
the selection strip, N being the list's `total`. Choosing it SHALL turn the
selection into a query selection: the strip SHALL read "All N matching
selected" with a way back to the page selection, and every bulk job the
strip creates SHALL send `selection: {query: <the page's current list query>}`
instead of `selection: {ids: [...]}`. The query SHALL carry the page's
filters, search, quick filter and sort exactly as the list request does, and
no paging keys. A refusal naming the instance ceiling SHALL be shown in the
dialog with the ceiling and the count. Changing a filter, the search or the
quick filter SHALL drop back to an empty selection.

#### Scenario: Export all 260 matching

- **GIVEN** a filtered list with total 260 and a page size of 25, all 25 rows selected
- **WHEN** the user chooses Select all 260 matching and runs a bulk action
- **THEN** `POST /api/bulk-jobs` SHALL carry `selection.query` with the page's filters and no `limit`, `offset` or `page`
- **AND** SHALL NOT carry `selection.ids`

#### Scenario: Above the ceiling

- **GIVEN** a query selection of 4,000 and an instance ceiling of 1,000
- **WHEN** the job creation is refused naming the ceiling
- **THEN** the dialog SHALL show the ceiling and the count, and nothing SHALL be written

#### Scenario: A filter change resets the selection

- **GIVEN** a query selection of all 260 matching
- **WHEN** the user changes a filter
- **THEN** the selection SHALL be empty and the strip SHALL be hidden

#### Scenario: One page, no offer

- **GIVEN** a list whose total fits on the visible page
- **WHEN** the user selects every row
- **THEN** no Select all matching offer SHALL appear

### Requirement: A count column can show its zero label as text

A column whose `aggregate` sets `zeroAs: "text"` SHALL show its `zeroLabel` for a zero count as muted text, not
through the column's widget; other counts SHALL keep the widget.

#### Scenario: DqOrganisaties Lopende zaken

- **GIVEN** a badge column counting open cases with `zeroLabel: "None"` and `zeroAs: "text"`
- **WHEN** one organisation has 1 open case and another none
- **THEN** the first row shows a "1" pill and the second the muted text "None"

### Requirement: A column can show stored values through a display map

The `valueMap` formatter SHALL show the label `formatterOptions.map` gives a stored value, and the stored value
when the map does not name it.

#### Scenario: DqOrganisaties Rechtsvorm

- **GIVEN** a column with formatter `valueMap` and map `{ "Besloten Vennootschap": "BV" }`
- **THEN** "Besloten Vennootschap" reads "BV" and "Stichting" reads "Stichting"

### Requirement: The index page offers a calendar view mode

`CnIndexPage` SHALL accept `calendar` as a `viewMode` value, offered only
when `config.viewModes` lists it, and SHALL render the current filtered
rows with `CnObjectCalendar` using `config.calendar.dateField`, the
optional `endDateField` and the optional `titleField`. A click on an
entry SHALL open the record as a row click does. A page that does not
list `calendar` SHALL behave exactly as before.

#### Scenario: An inspector sees the month's inspections

- GIVEN an Inspections page with `viewModes: ["table", "calendar"]` and `calendar.dateField: "inspectionDate"`
- WHEN the inspector switches to Calendar
- THEN this month's inspections appear on their dates
- AND clicking "Kerkstraat 12" opens that inspection

#### Scenario: An entry spans its days

- GIVEN `endDateField: "inspectionEnd"` and an inspection from the 3rd to the 5th
- WHEN the month renders
- THEN the entry shows on the 3rd, 4th and 5th

### Requirement: The calendar fetches only the visible month

In calendar mode the page SHALL add a range condition for the visible
month on the date field (and the end field when set) to the list query it
already sends, SHALL send it again when the month changes, and SHALL
remove it when leaving calendar mode. On a page showing a saved view it
SHALL use OpenRegister's `/api/views/{id}/calendar` with the month's
start and end.

#### Scenario: Next month asks for next month

- GIVEN the calendar shows September
- WHEN the user moves to October
- THEN the list request carries a range from 1 to 31 October on the date field
- AND the September entries are no longer shown

#### Scenario: The table is not narrowed after leaving

- GIVEN the user switched from Calendar back to Table
- WHEN the table loads
- THEN no month range is in the request

### Requirement: The calendar is reachable from the keyboard

Every day cell SHALL be focusable and movable with the arrow keys, every
entry SHALL be a button, and a "+N more" count SHALL be a button that
shows that day's records in the table view.

#### Scenario: A busy day opens as a list

- GIVEN a day with 9 inspections and `maxEventsPerDay` 3
- WHEN the user activates "+6"
- THEN the page shows the table filtered to that day with all 9

### Requirement: A user orders the columns of a list

The Columns tab of `CnIndexSidebar` SHALL let the user move a visible
column up or down, by drag and by keyboard buttons that call the same
method. `CnDataTable` SHALL render the columns in that order. The table
header SHALL NOT be a drag target.

#### Scenario: A buyer puts the supplier first

- GIVEN a Purchase orders list with columns Number, Date, Supplier, Amount
- WHEN the buyer opens Search and columns and moves Supplier to the top
- THEN the table shows Supplier, Number, Date, Amount

#### Scenario: The same move from the keyboard

- GIVEN the Columns tab has focus on Supplier
- WHEN the user activates Move up twice
- THEN Supplier is the first column

### Requirement: A user pins columns to the start of the table

The Columns tab SHALL let the user pin columns. A pinned column SHALL
move into the pinned block at the start of the table, and the pinned
columns SHALL stay in view when the table scrolls sideways. When any
column is pinned, the selection column SHALL be pinned as well.

#### Scenario: The name stays in view

- GIVEN a list with twelve columns wider than the screen
- WHEN the user pins Name and scrolls the table to the right
- THEN Name and the selection boxes stay visible beside the scrolled columns

### Requirement: The column layout is kept per user and per list

The visible columns, their order and the pinned count SHALL be stored in
the user's Nextcloud preferences under a key per list, and SHALL be
restored when the user opens the list again on any device. A saved view
that carries columns SHALL win while it is applied. Reset columns SHALL
remove the stored layout and show the page's own columns. A page with
`config.personalColumns: false` SHALL NOT store a layout.

#### Scenario: The layout survives a reload

- GIVEN a user who moved Supplier first and pinned it
- WHEN she reloads the page the next day on another laptop
- THEN Supplier is first and pinned

#### Scenario: A saved view wins while applied

- GIVEN a user with a personal layout and a saved view "Late orders" carrying its own columns
- WHEN she applies "Late orders"
- THEN the table shows the view's columns
- AND clearing the view shows her personal layout again

#### Scenario: Reset returns to the page's columns

- GIVEN a user with a personal layout
- WHEN she chooses Reset columns
- THEN the table shows the page's columns in the page's order and nothing is pinned

### Requirement: An index page can narrow its list with a segment switch beside the quick filters

An index page MAY declare `segmentFilters`, a list of `{ label, filter, default? }`. It MUST then draw them as a
segmented button group with one pressed entry and MUST merge the pressed entry's filter into every fetch together with
the active quick-filter tab. A page that does not declare `segmentFilters` MUST render and fetch as before.

#### Scenario: Mijn zaken and Open narrow together

- GIVEN a case list with quick filters Open and Alles and segment filters Mijn zaken (`assignee: @me`) and Alles
- WHEN Inês opens it
- THEN Mijn zaken is pressed and Open is the active tab
- AND the list holds Inês's open cases and the Open tab counts them

#### Scenario: Switching the segment keeps the tab

- GIVEN Mijn zaken is pressed and Afgerond is the active tab
- WHEN Inês presses Alles
- THEN the list holds every completed case and Afgerond stays the active tab
- AND the route query carries the pressed entry, so a reload keeps it

#### Scenario: A page without segment filters is unchanged

- GIVEN a page that declares no `segmentFilters`
- THEN no segmented group renders and the fetch carries no segment filter

---

### Requirement: A saved view's columns show while it is applied

A self-fetching index page SHALL seed its visible-column set again from its declared columns when those change after it opened (a saved view's `overrides.columns` laid over the page, or the page's own columns back when the view is left), as long as the person has not changed the set in the Columns tab.

#### Scenario: a view declares a column the page does not show
- GIVEN an index page whose columns are title, caseType, status and assignedGroup
- AND a saved view whose `overrides.columns` are title, two columns on `properties` and status
- WHEN the view is applied
- THEN the table shows exactly the view's four columns, in its order
- AND caseType and assignedGroup are not appended

#### Scenario: leaving the view
- GIVEN the view's columns are shown
- WHEN the page's own columns come back
- THEN the visible-column set is the page's again

#### Scenario: the person chose columns
- GIVEN the person changed the visible columns in the Columns tab
- WHEN a view lays other columns over the page
- THEN the person's set stays

### Requirement: A column marked hidden starts hidden

An index page SHALL leave a declared column with `hidden: true` out of the table until its visible-column set names
that column's key. On a self-fetching page the seeded visible set SHALL NOT name it, so the Columns tab shows it
switched off. A page without `hidden` on any column SHALL render its columns as before.

#### Scenario: No saved column set

- **GIVEN** an index page with columns `title`, `{ key: "meetingType", hidden: true }` and `location`, and no saved column set
- **WHEN** the table renders
- **THEN** it shows Vergadering and Locatie and no Soort column

#### Scenario: Turned on

- **GIVEN** the same page
- **WHEN** the visible-column set names `meetingType`
- **THEN** the Soort column shows

### Requirement: A lens with an operator in a key is counted through the list endpoint

When a quick filter or saved view that shows a count has a filter key ending in an operator (`field[op]`), or the
page's base filter has one, its count SHALL be the `total` of a list request with that filter, sent as the page's own
list request sends it. It SHALL NOT be counted through an aggregation endpoint. Other entries SHALL keep their grouped
or value request.

#### Scenario: Upcoming meetings

- **GIVEN** an index page with quick filters "Komende" `{ "scheduledDate[gte]": "@today" }` and "Afgerond" `{ lifecycle: "closed" }`, both with `showCount`
- **WHEN** the counts load and five meetings are scheduled from today
- **THEN** "Komende" shows 5, counted by a list request with `scheduledDate[gte]` set to today's resolved date and `_limit=1`
- **AND** "Afgerond" is still counted by the aggregation endpoint

### Requirement: A quick filter can set its own order

A quick filter with `sort` SHALL order the list by it while that filter is active (single mode). Selecting a quick
filter without `sort` after one with `sort` SHALL return the list to the page's order. A page whose quick filters have
no `sort` SHALL sort as before.

#### Scenario: Upcoming and past meetings

- **GIVEN** a meetings index sorted `scheduledDate` desc, with lenses Komende (`sort: { key: "scheduledDate", order: "asc" }`, default) and Afgerond (no sort)
- **WHEN** the page opens
- **THEN** the list request orders `scheduledDate` asc
- **WHEN** the person selects Afgerond
- **THEN** the list request orders `scheduledDate` desc

### Requirement: The search placeholder can differ per view

CnIndexPage SHALL show `searchPlaceholderByView[<open view>]`, through the app's translate, as the search field's
placeholder when it names the open view (`table`, `cards`, `board`, `map`), and the page's (or its preset's)
`searchPlaceholder` otherwise.

#### Scenario: DqWerkbord

- **GIVEN** the cases list with `searchPlaceholderByView: { board: "Search by case or requester" }`
- **WHEN** the reader switches to the board view
- **THEN** the search field asks "Zoek op zaak of verzoeker"

### Requirement: The search page keeps its term in the search box

An index page on the `search` source SHALL start its search box with the source's term (`sourceConfig.term`, else the
address's `?q=` or `termQuery`) and SHALL search again with what the box holds. Once the box has been used, an empty box
SHALL search nothing. On the board look the Active line SHALL show the term as the first chip, "Search term: {term}";
removing that chip, or "Clear all", SHALL empty the box.

#### Scenario: Opened from the header search

- **GIVEN** the search page opened at `/search?q=Lindelaan`
- **WHEN** the page loads
- **THEN** the search box holds "Lindelaan", the results are for "Lindelaan" and the Active line reads "Zoekterm: Lindelaan"

#### Scenario: A new term

- **GIVEN** the page showing results for "Lindelaan"
- **WHEN** the reader types "Molenweg" in the search box
- **THEN** the results and the chip are for "Molenweg"

#### Scenario: The chip removed

- **GIVEN** the chip "Zoekterm: Lindelaan"
- **WHEN** the reader removes it
- **THEN** the box is empty and no results are shown

### Requirement: A column turned on in the sidebar gets the page's column overrides

An index page SHALL apply its `columnOverrides` to a schema column the person turns on in the sidebar's Columns tab,
the same way it applies them to a column the page declares. A column without an override for its key SHALL be
built from the schema as before.

#### Scenario: A date column turned on in the sidebar

- **GIVEN** an index page with the columns `title`, a schema property `scheduledDate` with format `date`, and
  `columnOverrides` `{ scheduledDate: { formatter: "numericDate" } }`
- **WHEN** the person turns on `scheduledDate` in the Columns tab
- **THEN** the table's `scheduledDate` column has the formatter `numericDate`

#### Scenario: A column without an override

- **GIVEN** the same page with `columnOverrides` `{ title: { label: "Name" } }`
- **WHEN** the person turns on `scheduledDate` in the Columns tab
- **THEN** the table's `scheduledDate` column has its schema label "Date" and no formatter

### Requirement: Both column pickers show a column's override label

The sidebar's Columns tab and the table header's column menu SHALL show the same label for a schema column. When
`columnOverrides` sets a `label` for a key, both SHALL show that label; otherwise both SHALL show the schema label.

#### Scenario: An override label

- **GIVEN** an index page with `columnOverrides` `{ title: { label: "Name" } }`
- **WHEN** the person opens the sidebar's Columns tab
- **THEN** the `title` column is listed as "Name", as it is in the table header's column menu

### Requirement: A sort option can take its rows from an endpoint

A self-fetch index page SHALL offer a `sortSelectOptions` entry that names a `source` in the sidebar's Sort section. The entry SHALL be chosen by its value and SHALL have no direction. While it is chosen, the page SHALL list the endpoint's rows in the endpoint's order, with its search box, sidebar filters and pager applied to those rows in the browser.

- An option with `default: true` SHALL be chosen when the page opens, unless the address carries an `_order`.
- An order by sort keys SHALL leave it. That includes a column header click in the table view.
- When the endpoint fails, the page SHALL order the self-fetched list by the option's `order` and show its `failedNote`.
- `selectSortOption(value)` SHALL choose an option by its value.

#### Scenario: The page opens on urgency

- **GIVEN** an option `urgency` with `default: true` and a source whose entries carry the case at `case`
- **WHEN** the page opens
- **THEN** it lists the cases in the endpoint's order, and the Sort section shows "Current order: Urgency"

#### Scenario: Search and filters narrow the ranked rows

- **GIVEN** the urgency rows are listed
- **WHEN** the reader types a term or picks a status in the sidebar
- **THEN** only the matching rows remain, in their ranked order, from page 1

#### Scenario: A column header leaves the ranked order

- **GIVEN** the urgency rows are listed in the table view
- **WHEN** the reader clicks the Title header
- **THEN** the list is the self-fetched one ordered by title

#### Scenario: The endpoint fails

- **WHEN** the urgency endpoint answers an error
- **THEN** the list is the self-fetched one ordered by the option's `order`, with the `failedNote` above it

### Requirement: A row field the source supplies reaches every order

A source's `carry` fields SHALL be copied onto each of its rows. With `annotate: true` they SHALL also be copied onto the rows of every other order that share the row's `idPath` identity, unless that row already holds the field. A `cardLayout.headPill` naming such a field SHALL draw it.

#### Scenario: A tier pill under Newest

- **GIVEN** a source with `carry: ['deadlineTier']` and `annotate: true`, and a card layout whose head pill reads `deadlineTier`
- **WHEN** the reader chooses Newest
- **THEN** each card of a ranked case still shows its tier pill

#### Scenario: Read only for the carried fields while the option is not chosen

- **GIVEN** an annotating source with `annotateParams: { rows: 'ids' }`, on a page that does not open on its option
- **WHEN** the page reads the source to annotate the other orders
- **THEN** the request carries `rows=ids` beside the source's `params`, so the endpoint can answer ids and carried fields instead of whole rows
- **AND WHEN** the reader then chooses the option
- **THEN** the page reads the source again without `annotateParams`, lists none of the slim rows meanwhile, and drops a slim answer that lands after it

### Requirement: The index page offers a board bound to the status field

`CnIndexPage` SHALL accept `board` as a `viewMode` value, offered only
when `config.viewModes` lists it. The board SHALL take its columns from
the field named by `config.board.statusField`, using that field's enum
values or its declared lifecycle states, in the order the schema
declares. A status the schema hides SHALL NOT be a column. A page whose
`board.statusField` names a field carrying neither an enum nor a
lifecycle SHALL fail manifest validation, naming the page. Each column
SHALL page its cards and SHALL label a count it cannot confirm as the
loaded count. The default `viewMode` SHALL remain `table`, and a page
listing neither new mode SHALL behave exactly as before.

#### Scenario: The board renders the stages the schema declares

- **GIVEN** a case schema whose `status` field declares five lifecycle states in order
- **WHEN** a user switches the case list to the board
- **THEN** five columns render in that order, each holding the cases in that state

#### Scenario: A hidden status is not a column

- **GIVEN** a status the schema marks hidden
- **WHEN** the board renders
- **THEN** no column exists for it

#### Scenario: A field that cannot carry a board is refused at build time

- **GIVEN** a page declaring `board.statusField` pointing at a free-text field
- **WHEN** the manifest is validated
- **THEN** validation fails and the message names the page and the field

@e2e exclude manifest validation is a build-time check; covered by the manifest unit tests.

### Requirement: Moving a card runs a transition and a refusal is shown

Dropping a card in another column SHALL ask the host to run the
transition from the card's current status to that column's status.
`CnBoardView` SHALL NOT write the status field directly. A refused
transition SHALL return the card to its column and SHALL render the
refusal message the host returned. A card whose status changed since the
board loaded SHALL be re-read and the move SHALL NOT be forced. Every
column SHALL be reachable from the card menu as Move to, running the same
transition.

#### Scenario: A drag advances a case

- **GIVEN** a case in "in behandeling" on a board
- **WHEN** a handler drags it to "afgehandeld" and the transition is allowed
- **THEN** the card sits in "afgehandeld" and the case records the transition

#### Scenario: A guard refuses, and says why

- **GIVEN** a case whose case type refuses a decision before the advice is filed
- **WHEN** a handler drags it to "besluit genomen"
- **THEN** the card returns to its column and the guard's own message is shown

#### Scenario: The keyboard does what the mouse does

- **GIVEN** a handler operating the board from the keyboard
- **WHEN** they open a card menu and choose Move to "afgehandeld"
- **THEN** the same transition runs and the same refusal path applies

#### Scenario: Somebody else moved it first

- **GIVEN** a board loaded before a colleague advanced the same case
- **WHEN** the handler drops the card in a third column
- **THEN** the row is re-read, the move is not forced, and the board shows the case where it now is

### Requirement: A board groups into rows by a second field

`config.board.swimlaneField` SHALL group the cards into rows while the
columns remain the stages. With no `swimlaneField` the board SHALL render
one row and no row headers. A card with no value for the field SHALL land
in one named row and SHALL NOT be dropped. A row SHALL collapse, and
SHALL stay collapsed while the user remains on the view.

#### Scenario: A board split by afdeling

- **GIVEN** a board with `swimlaneField` set to `afdeling` and three afdelingen in the result
- **WHEN** the board renders
- **THEN** three rows render, each with the same stage columns

#### Scenario: Work with no afdeling is still visible

- **GIVEN** four cases with no afdeling
- **WHEN** the board renders
- **THEN** they appear in one named row rather than disappearing

### Requirement: The date axis shows overlapping work and hides nothing

`CnIndexPage` SHALL accept `dateAxis` as a `viewMode` value, offered only
when `config.viewModes` lists it. Rows carrying both
`config.dateAxis.startField` and `endField` SHALL render on a time scale,
one lane per `laneField` value, so overlaps are visible. Rows missing
either date SHALL render in a visible unplanned lane. The view SHALL NOT
reschedule anything. Every bar SHALL carry an accessible name and the
view SHALL be operable from the keyboard.

#### Scenario: Two hearings in one week, on one handler

- **GIVEN** two cases with overlapping start and end dates on the same handler
- **WHEN** the date axis renders with `laneField` set to the handler
- **THEN** both bars render in that handler's lane and the overlap is visible

#### Scenario: An undated case is not lost

- **GIVEN** a case with a start date and no end date
- **WHEN** the date axis renders
- **THEN** it appears in the unplanned lane, named

#### Scenario: Nothing is rescheduled from the view

- **GIVEN** a user on the date axis
- **WHEN** they drag a bar
- **THEN** nothing moves and no date is written

### Requirement: Each view mode keeps its own filter

A filter a user sets while on one view mode SHALL NOT follow them to
another view mode of the same view. The view's own criteria SHALL apply
to every mode. Switching modes SHALL keep the view route in the address
bar.

#### Scenario: The board filter stays on the board

- **GIVEN** a user who filters the board to one afdeling
- **WHEN** they switch to the table
- **THEN** the table shows the view's rows unfiltered by the afdeling they picked

#### Scenario: The view's criteria apply everywhere

- **GIVEN** a view whose criteria are "open cases in my team"
- **WHEN** the user switches between table, board and date axis
- **THEN** every mode shows only open cases in their team

### Requirement: A column can show row actions as buttons

A column with `widget: "actions"` SHALL show, on each row, the page's row actions named in `widgetProps.actions` that are
visible for the row, as buttons in that order. A click SHALL run the action as its row menu entry does and SHALL NOT open
the row. The column SHALL NOT sort.

#### Scenario: The postvak

- **GIVEN** row actions `link-case` ("Aan zaak koppelen") and `new-case` ("Nieuwe zaak") and a column
  `{ key: "do", widget: "actions", widgetProps: { actions: ["link-case", "new-case"] } }`
- **THEN** each message shows both buttons
- **AND** clicking "Aan zaak koppelen" runs that action for the message

### Requirement: A table can show its rows in sections by a field

`CnDataTable` SHALL, when `rowGroups.field` is set and `reorderable` is off,
render the rows in sections by the value of that field, each section opened by
a head row spanning all columns. The head SHALL show the `titleField` (default
`title`) and `descriptionField` (default `description`) of the record whose
`keyField` (default `id`) equals the group value, and a meta line filled from
`metaTemplate` with that record plus `{count}`. The records SHALL come from
`rowGroups.groups`, else from one GET of `rowGroups.source.url` read at
`source.path` (default `results`). Sections SHALL follow the order of the
records, then groups no record describes (titled by their value), and the rows
without a value SHALL come last under `ungroupedTitle`. Within a section the
rows SHALL keep their order. `CnIndexPage` SHALL forward `config.rowGroups`.

#### Scenario: Case types per package

- **GIVEN** `rowGroups: { field: "package", source: { url: "/apps/x/api/packages" }, descriptionField: "summary", metaTemplate: "{count} types", ungroupedTitle: "Own" }`
- **AND** the endpoint returns packages a and b, in that order
- **AND** the rows hold two rows of b, one of a and one with an empty package
- **WHEN** the table renders
- **THEN** it shows a head "a" with a's summary and "1 types", then a's row
- **AND** then a head "b" with "2 types" and b's two rows
- **AND** last a head "Own" with the row without a package
- @e2e exclude section ordering and head text, covered by `tests/utils/rowGroupSections.spec.js`

#### Scenario: The source cannot be read

- **GIVEN** `source.url` answers with an error
- **WHEN** the table renders
- **THEN** each section is titled by its raw group value and the rows still show
- @e2e exclude failure path, covered by `tests/utils/rowGroupSections.spec.js`

### Requirement: A member's status message reads as information

The users source SHALL tone a member's day line as success when present, warning when absent (with or without an end date) and information otherwise.

#### Scenario: Jamal is out in the field
- GIVEN his status message is "Buiten"
- THEN his Today pill is the information tone

### Requirement: The users source filters from its table heads

The `users` index source SHALL declare `headerFilters: true` and `searchFields` for `displayname[like]` (`nameLike`, name or function), `roles[like]` (`rolesLike`), `email[like]` (`emailLike`) and `today` (`today`, the picked values). A load with any of them SHALL narrow the members already read for the group without a new request; the total SHALL count what matches.

#### Scenario: Rollen contains "teamleider"
- GIVEN the Vergunningen members are read
- WHEN the Rollen head filters on "teamleider"
- THEN only Lars de Koning is listed, and no member is read again

### Requirement: The users source pages, searches and sorts its members

The `users` index source SHALL declare `pages: true`, `searchParam: "search"` and a `sortParam` giving `sortKey` / `sortOrder`. It SHALL read a group's members once and answer a load for the same group with another page, term or order from them without a request. The search SHALL match the name, function, roles and e-mail; `total` SHALL count the members that match.

#### Scenario: A department of three, two per page
- GIVEN the group Vergunningen with three members
- WHEN the page loads with limit 2, offset 0, then offset 2
- THEN the first page lists two members, the second one, and the total is 3, with one read of the group

### Requirement: A member's row menu opens their profile and mails them

The `users` index source SHALL declare row actions "Open profile", a link to `/u/<uid>`, and "Send email", a `mailto:` link shown only for a member with an e-mail address.

#### Scenario: Sanne Bakker
- GIVEN Sanne Bakker with s.bakker@zuiddrecht.nl in the Vergunningen list
- WHEN her row menu opens
- THEN it offers "Profiel openen" and "E-mail verzenden", both links

### Requirement: A members list sorts on every column

The users index source SHALL mark its Employee, Roles, E-mail and Today columns sortable.

#### Scenario: Afdelingen
- THEN every head draws a sort chevron and a click orders the members by that column

### Requirement: A row offers the actions the record offers

An index page SHALL render a row action menu holding the actions the host
returns as available on that record for the calling user. The menu SHALL
NOT offer an action the caller may not run, and SHALL NOT add an action
the page has not declared. The refusal reason for a refused action SHALL
be available on request. Actions SHALL arrive with the list rows in one
call, and only the row whose menu is opened SHALL re-ask.

#### Scenario: Forty cases processed without opening one

- **GIVEN** a case list where the handler may assign, reject and close
- **WHEN** they open a row menu
- **THEN** those three actions are offered and run against that case without opening it

#### Scenario: An action a guard refuses is not offered

- **GIVEN** a case whose case type refuses a decision before advice is filed
- **WHEN** the handler opens the row menu
- **THEN** the decision action is absent, and its refusal reason is available on request

#### Scenario: Ninety rows, one request

- **GIVEN** a list page of ninety rows
- **WHEN** it loads
- **THEN** the available actions arrive with the rows in one call

@e2e include Load a case list whose rows carry their allowed actions; open a row menu; assert the offered actions and that a guarded one is absent.

### Requirement: A field is edited from the row

An index page SHALL be able to open a quick edit over the list for the
fields it names, rendering the same form widgets the detail page renders.
A field the caller may not write SHALL NOT be editable. Saving SHALL
replace that row in place and SHALL keep the list's scroll position. A
save against a row another user has changed SHALL show both values and
SHALL overwrite nothing.

#### Scenario: One field, no round trip

- **GIVEN** a handler triaging ninety cases who needs to set the afdeling
- **WHEN** they quick edit that field from the row and save
- **THEN** the row updates in place and the list keeps its position

#### Scenario: A field you may not write

- **GIVEN** a field the caller has read access to only
- **WHEN** the quick edit opens
- **THEN** the field renders read-only

#### Scenario: Two handlers, one row

- **GIVEN** a row a colleague changed after the list loaded
- **WHEN** the handler saves a quick edit on it
- **THEN** both values are shown, nothing is overwritten, and the handler chooses

@e2e include Open a quick edit from a row, save one field, assert the row updated and the scroll position held.

### Requirement: A row shows the state indicators the page declares

An index page SHALL accept `rowIndicators`, each declaring a field, a
condition, an icon and a text. Each indicator SHALL render with a text
alternative and a tooltip, and SHALL NOT rely on colour alone. Beyond the
declared cap, the remaining indicators SHALL move into the row menu. A
page declaring no indicators SHALL render its rows as today.

#### Scenario: Suspension, extension, hierarchy and a decision, at a glance

- **GIVEN** a case list declaring those four indicators
- **WHEN** a suspended case with a decision renders
- **THEN** two icons appear on the row, each with its text alternative

#### Scenario: Colour is never the only signal

- **GIVEN** a user who cannot distinguish the indicator colours
- **WHEN** the row renders
- **THEN** every indicator is identifiable from its icon and its text alternative

@e2e include Render a case list declaring four indicators; assert two icons on a suspended decided case and read each text alternative.

### Requirement: The list sorts and colours on a priority it reads

An index page SHALL render the derived priority a record carries as a
chip, and SHALL offer it as a sort. The list SHALL NOT compute a
priority. A record with no priority SHALL sort last under a descending
priority sort and SHALL stay visible. The chip's colour SHALL come from
the schema's own enum colour.

#### Scenario: The queue sorts by what matters

- **GIVEN** cases carrying a priority derived from impact and urgency
- **WHEN** a handler sorts the list by priority, descending
- **THEN** the highest priority cases are first and the chip shows the value

#### Scenario: A case with no priority is not hidden

- **GIVEN** a case with no priority value
- **WHEN** the list is sorted by priority descending
- **THEN** it appears at the end of the list

#### Scenario: The list does not invent a priority

- **GIVEN** a record whose priority field is absent from the response
- **WHEN** the row renders
- **THEN** no chip renders and no value is computed in the component

@e2e include Sort a seeded queue by priority descending; assert the order and that a case with no priority is last and still visible.

### Requirement: The page renders its lenses as tabs

An index page SHALL be able to name saved views that render as tabs
instead of as entries in the views control. A view SHALL appear as a tab
or in the control, never in both. A lens whose criteria read the user's
claimed teams and subjects SHALL narrow every list it applies to, and the
claimed teams SHALL be a personal preference stored with the others.

#### Scenario: All, mine and unassigned on one page

- **GIVEN** a case list naming three views as tabs
- **WHEN** the page renders
- **THEN** three tabs render over one list, each with its own view criteria

#### Scenario: A caseworker in three teams sees three teams

- **GIVEN** a user who has claimed three teams
- **WHEN** they open the lens narrowed to their teams
- **THEN** the list holds the cases of all three and nothing else

@e2e include Render a case list naming three views as tabs; click each; assert the tab strip, the views control and the rows.

### Requirement: A record type has its own list page and a count

The host SHALL be able to declare a list page and a navigation entry per
record type, each carrying a count. The count SHALL come from the list's
own count query and SHALL refresh when the list does. A count the page
cannot confirm SHALL be absent rather than stale. These entries SHALL
count against the app's navigation budget.

#### Scenario: Thirty case types, thirty lists

- **GIVEN** an app declaring a list page per case type
- **WHEN** the navigation renders
- **THEN** each type has an entry with its own list and a count

#### Scenario: An unconfirmed count says nothing

- **GIVEN** a list whose count query failed
- **WHEN** the navigation renders
- **THEN** the entry renders with no count, not with the previous one

@e2e include Declare a list page per case type; assert an entry with a count, and no count at all when the count query fails.

### Requirement: The repeated actions run from the keyboard and are discoverable

The list SHALL offer keyboard shortcuts for moving between rows, opening
a record, running its primary action, quick editing, selecting and
running a bulk action. Every shortcut SHALL be listed in the command
palette and reachable from a help key on the list, and SHALL be written
into the component reference.

#### Scenario: Sixty cases a day, from the keyboard

- **GIVEN** a handler on a case list
- **WHEN** they move down three rows, open the row menu and run the primary action, using only the keyboard
- **THEN** each step works and focus stays where the user can see it

#### Scenario: A shortcut nobody can find does not count

- **GIVEN** a handler who has never used the list
- **WHEN** they press the help key
- **THEN** every shortcut the list offers is listed

@e2e include Move down three rows, open the row menu and run the primary action with the keyboard only; press the help key and assert every shortcut is listed.

### Requirement: A column aggregate can list the related records

`CnDataTable` SHALL render a column whose `aggregate` has `op: "list"` and a
`field` as the `field` values of the related OpenRegister records, ordered by
`aggregate.sort` (numeric values compared as numbers), empty values left out,
joined by `aggregate.separator` (default `", "`). When `aggregate.where` holds
exactly one `"@self.<path>"` value, the component SHALL read every visible row
in one list request, with that key set to the list of the rows' values and
`_limit` set to `aggregate.limit` (default 500), and SHALL split the answer
per row on that key. Otherwise it SHALL read each row on its own. A row with no
related record SHALL read as a `max` aggregate with no value does.

#### Scenario: Steps of every case type in one request

- **GIVEN** a column with `aggregate: { schema: "statusType", op: "list", field: "name", sort: "order", where: { caseType: "@self.id" } }`
- **AND** the visible rows are case types t1, t2 and t3
- **WHEN** the table loads its aggregates
- **THEN** it sends one list request with `caseType` = [t1, t2, t3]
- **AND** t1's cell reads its status names in `order`, joined by ", "
- **AND** t3, which has no status types, reads "—"
- @e2e exclude request shaping and value mapping, covered by `tests/utils/rowAggregateList.spec.js`

#### Scenario: A filter without one row link

- **GIVEN** a list aggregate whose `where` reads two row fields
- **WHEN** the table loads its aggregates
- **THEN** each row is read with its own list request
- @e2e exclude request shaping, covered by `tests/utils/rowAggregateList.spec.js`

### Requirement: The board actions bar's rows are a section apart

In the board look the actions bar SHALL use the board section gap (20px) between its rows and 8px between items on a row.

#### Scenario: Contracten
- THEN the search row starts 20px under the quick filters

### Requirement: A board card is a container, and its actions are controls

A card on `CnBoardView` SHALL be a non-interactive container. It SHALL NOT
carry `tabindex`, a click handler or a key handler, and it SHALL NOT be given
`role="button"`.

Each thing a person can do on a card SHALL be its own native control, and those
controls SHALL be siblings rather than nested. Opening a card SHALL be a
`<button>` whose accessible name is the card's label. Moving a card SHALL
remain the existing `<select>`, and that `<select>` SHALL NOT be a descendant of
the opening button.

The cards in a column SHALL form a list, so that each card is a list item and
the number of cards in the column is conveyed. The column itself SHALL remain a
list item of the board's own list of columns.

Dragging SHALL stay on the card container, which SHALL keep `draggable` and its
`dragstart` handler. The `card-click` event and its payload SHALL NOT change.

#### Scenario: A card announces what it is, not only what it is called

- **GIVEN** a board with cards in a column
- **WHEN** a screen-reader user moves through the column
- **THEN** each card is announced as a list item, with the column's card count, and the control that opens it is announced as a button carrying the card's name

@e2e exclude asserted with axe in tests/a11y/CnBoardView.a11y.spec.js; the announcement itself is not observable from Playwright.

#### Scenario: Space opens a card, as Enter does

- **GIVEN** a handler moving through a board from the keyboard
- **WHEN** they focus a card's opening control and press Space
- **THEN** the card opens, emitting the same `card-click` payload that Enter and a pointer click emit

@e2e exclude a keyboard-only interaction on one component; asserted in tests/components/CnBoardView.spec.js as the element type, which is the guarantee. Measured while building this: dispatching keydown Enter, then keydown and keyup Space, on a native button in this jsdom fires the click handler ZERO times, because jsdom does not implement a button's activation behaviour. A test that simulated the key could only pass if the component hand-rolled key handling, which is the thing being removed, so the assertion is that the control is a native `button type="button"` and the activation is the browser's.

#### Scenario: The move control is reachable from the keyboard

- **GIVEN** a card whose board allows moves
- **WHEN** a handler tabs past the card's opening control
- **THEN** the Move to select is the next stop, operable on its own, and it is not inside the opening control

@e2e exclude the keyboard move path is a component concern; asserted in tests/components/CnBoardView.spec.js.

#### Scenario: A pointer affordance does not make the card focusable

- **GIVEN** a board that lets a pointer click anywhere on a card to open it
- **WHEN** a keyboard user tabs through the column
- **THEN** each card offers exactly one tab stop per action it carries, and the card container is not one of them

@e2e exclude a tab-order assertion over one component; asserted in tests/components/CnBoardView.spec.js.

### Requirement: The board carries an accessibility spec of its own

`CnBoardView` SHALL have a spec under `tests/a11y/`, run by
`npm run check:a11y`, asserting the rendered board against axe.

The library's main unit lane stubs `@nextcloud/vue` down to a permissive
element, so an accessibility assertion made there passes against markup that
has no ARIA in it. A component without a `tests/a11y/` spec is therefore not
covered by anything, and its absence is indistinguishable from its success.

#### Scenario: The board is judged by axe

- **GIVEN** a board rendered with two columns and cards in each
- **WHEN** `npm run check:a11y` runs
- **THEN** the board is one of the suites it reports, and it passes with no axe violations

@e2e exclude this is the a11y jest lane, not a browser journey.

#### Scenario: The spec can fail

- **GIVEN** the accessible name removed from a card's opening control
- **WHEN** the a11y spec runs
- **THEN** it fails and names that control

@e2e exclude a mutation check on a unit spec.

### Requirement: A board page can leave out its count line

In the board look, when `showCount` is false and the page sets neither countText nor countSubtitle, the header description SHALL be the page description without the default count line.

#### Scenario: Afdelingen
- WHEN dossiq's departments page sets showCount false
- THEN no "5 van 5" line shows under the title

### Requirement: The board folder pane's Alle row keeps its icon

In the board look the folder pane's "All" row SHALL show its 18px icon 8px before the label, and folder counts SHALL use the hairline ground with the secondary ink.

#### Scenario: Afdelingen
- THEN "Alle" reads with its icon, and "27" sits on the hairline grey

### Requirement: The selected folder heads the list from outside its card

In the board look, a CnIndexPage whose list is headed by the selected folder (scope heading) SHALL frame its table and footer as the card, with the heading above it. The Active line SHALL NOT draw a chip for the folder pane's `filterField`.

#### Scenario: Vergunningen
- GIVEN DqAfdelingen with Vergunningen picked in the folder pane
- THEN "Vergunningen" and "Fysiek domein · 3 medewerkers" stand above the bordered table, and the Active line shows no "group: …" chip

### Requirement: A list page's header note is 14px in the board look

The header meta of a CnIndexPage in the board look SHALL be 14px.

#### Scenario: Contracten
- THEN "38 contracten bij 21 leveranciers" reads 14px

### Requirement: The list and one record sit side by side

An index page SHALL accept `splitView` with `enabled` and a
`breakpoint`. On a page that declares it, opening a row SHALL render the
record beside the list at `/<page>/split/:id`, and the list SHALL keep
its scroll position, its selection and its loaded page. Below the
breakpoint the same address SHALL render the full detail page. The pane
SHALL mount the same detail component the full route mounts. A record
saved in the pane SHALL replace its row in the list in place, without
refetching the list. A page that does not declare `splitView` SHALL
render as it does today.

#### Scenario: Triage without losing your place

- **GIVEN** a handler scrolled to row 180 of a 400-case list on a page declaring `splitView`
- **WHEN** they open a case and close it again
- **THEN** the list is still at row 180 with the same selection

#### Scenario: The same link opens on a phone

- **GIVEN** a split-view address sent from a laptop
- **WHEN** it is opened on a screen narrower than the breakpoint
- **THEN** the full detail page renders at that same address

#### Scenario: An edit updates the row without a refetch

- **GIVEN** a case open in the split pane
- **WHEN** the handler changes its status and saves
- **THEN** that row updates in the list, the scroll position is unchanged, and no new page request is made

### Requirement: A record steps to the next one in the list it came from

A detail page opened from a list SHALL offer next and previous, stepping
through that list in its current filter and sort. The list context SHALL
live in the route so a reload keeps it. A detail page opened without list
context SHALL offer neither, rather than inferring an order. The first
and the last record SHALL say so rather than wrapping.

#### Scenario: A handler works a queue of forty

- **GIVEN** a handler who opened the fourth case of a filtered list
- **WHEN** they choose next
- **THEN** the fifth case of that same filtered list opens

#### Scenario: A reload keeps the queue

- **GIVEN** a handler on a case reached from a list
- **WHEN** they reload the page
- **THEN** next and previous still step through the same list

#### Scenario: A bare link offers no guess

- **GIVEN** a link to a case with no list context
- **WHEN** it is opened
- **THEN** next and previous are absent

### Requirement: The active tab is part of the address

A detail page with tabs SHALL put the active tab in the address, and
opening that address SHALL open that tab. An address naming a tab that
does not exist, or that the user may not see, SHALL fall back to the
first tab they may see and SHALL say so once. The tabless address SHALL
redirect to the canonical one. Browser back and forward SHALL walk the
tabs the user visited.

#### Scenario: A colleague is pointed at the evidence

- **GIVEN** a case with a Documents tab
- **WHEN** a handler copies the address while on that tab and sends it
- **THEN** the colleague opens on the Documents tab

#### Scenario: A tab that is not theirs

- **GIVEN** an address naming a tab the user may not see
- **WHEN** it is opened
- **THEN** the first tab they may see renders, with one message saying why

### Requirement: A reference previews in place

A reference to another record SHALL show a summary of that record on
focus and on hover, without leaving the page. The preview SHALL close on
escape and on blur and SHALL NOT trap focus. Each referenced record SHALL
be fetched at most once per page. A reference to a record the user may
not read SHALL render plainly, with no preview and no request.

#### Scenario: The summary without the round trip

- **GIVEN** a case note referencing another case
- **WHEN** the handler focuses the reference
- **THEN** a summary of that case appears in place and escape closes it

#### Scenario: Forty references, not forty requests

- **GIVEN** a list with forty references to the same twelve records
- **WHEN** the user moves the pointer across all forty
- **THEN** at most twelve requests are made

#### Scenario: A reference to a record you may not read

- **GIVEN** a reference to a case outside the user's access
- **WHEN** they focus it
- **THEN** no preview opens and no request is made

### Requirement: A person orders their own lists and their own navigation

A list SHALL accept a manual row order, dragged by the user and held per
user and per list. The order SHALL NOT be written onto the records. The
navigation entries of the shared lists SHALL be reorderable per user.
Both orders SHALL be operable from the keyboard.

#### Scenario: Two users, one shared list, two orders

- **GIVEN** a shared list two users have each dragged into their own order
- **WHEN** each opens the list
- **THEN** each sees their own order and neither sees the other's

#### Scenario: The order is not on the record

- **GIVEN** a user who has ordered a list by hand
- **WHEN** the records are exported
- **THEN** the export carries no ordering field

### Requirement: A person sets how the product opens for them

A user SHALL be able to set their landing page, their pinned navigation
entries, their date display and the view each record type opens on. These
SHALL be stored in Nextcloud personal settings, not in a component store.
An app default, an administered value and a personal value SHALL resolve
in that order. An instance setting that turns personal customisation off
SHALL collapse the personal layer and SHALL say so in the interface. A
relative date SHALL always carry its absolute date in its accessible name
and its tooltip.

#### Scenario: A caseworker opens where they work

- **GIVEN** a user who has set their landing page to the queue
- **WHEN** they open the app
- **THEN** the queue renders

#### Scenario: The last used view comes back

- **GIVEN** a user who last read cases as a board and tasks as a table
- **WHEN** they return to each list
- **THEN** each opens in the mode they last used

#### Scenario: A relative date never hides the term

- **GIVEN** a user who has chosen relative dates
- **WHEN** a case shows "3 dagen geleden"
- **THEN** the absolute date is in the accessible name and in the tooltip

#### Scenario: Customisation switched off says so

- **GIVEN** an instance with personal customisation switched off
- **WHEN** a user opens their preferences
- **THEN** the personal options are shown as unavailable with the reason, not silently ignored

### Requirement: The detail page is reachable and readable from the keyboard

A detail page SHALL render a skip link, visible on focus, that reaches
the primary action the page declares. A widget SHALL be able to declare
that it is high contrast, exposing the flag to the theme without choosing
any colour itself.

#### Scenario: One key to the primary action

- **GIVEN** a case page whose primary action is "Zaak afhandelen"
- **WHEN** a keyboard user tabs into the page and follows the skip link
- **THEN** focus lands on that action

#### Scenario: The widget declares, the theme decides

- **GIVEN** a widget declaring high contrast
- **WHEN** it renders
- **THEN** the flag reaches the theme and the component sets no colour of its own

@e2e exclude the flag is a declaration read by the theme; covered by the widget unit tests and the theme's own suite.

### Requirement: A folder may declare its own schema

A `folderSidebar` folder entry SHALL accept optional `schema` and `register`
keys. `register` SHALL default to the page's own `register` prop when
omitted. A folder that declares neither key SHALL filter the page's existing
schema exactly as before.

#### Scenario: Folder without schema is unaffected

- **GIVEN** a `folderSidebar` folder with no `schema` key
- **WHEN** the folder is selected
- **THEN** the page keeps its own register and schema and filters by
  `filterField`/`field` as it does today

#### Scenario: Folder with schema validates with no manifest schema change

- **GIVEN** a folder entry `{ "id": "kvkCompany", "schema": "kvkCompany" }`
- **WHEN** the manifest is validated
- **THEN** validation passes, because `config` already accepts arbitrary
  keys

@e2e exclude manifest shape only, no browser surface; covered by the
component test in Task 1.

### Requirement: Selecting a schema folder switches the loaded object type

When the active `folderSidebar` folder declares `schema`, `CnIndexPage`
SHALL load that register and schema in place of its own `register`/`schema`
props: columns, fetch, pagination, facets and the live-update subscription
SHALL all key off the folder's object type while it is active. Returning to
"All", or to a folder that declares no `schema`, SHALL restore the page's own
object type.

#### Scenario: Switching to a schema folder reloads the list

- **GIVEN** a Contacts index page over `brpPerson` with a folder "Organisations"
  declaring `schema: kvkCompany`
- **WHEN** the user selects "Organisations"
- **THEN** the table shows `kvkCompany` rows and columns and the fetch
  targets `dossiq-kvkCompany`

#### Scenario: Returning to All restores the page's own schema

- **GIVEN** the state above, with "Organisations" active
- **WHEN** the user selects "All"
- **THEN** the table shows `brpPerson` rows again

#### Scenario: Live updates follow the active schema

- **GIVEN** the state above, with "Organisations" active
- **WHEN** a `kvkCompany` object changes on the server
- **THEN** the table reflects the change, and a subsequent `brpPerson`
  change made while still on "Organisations" does **not** appear until the
  user switches back

#### Scenario: A page with no schema-declaring folders is unchanged

- **GIVEN** an existing `folderSidebar` page whose folders never declare
  `schema` (`source: custom`, `field`, `register`, or `files`)
- **WHEN** any folder is selected
- **THEN** the fetch, pagination and subscription behave exactly as they do
  without this change

@e2e include Render an index page with a folder that declares `schema` and
one that does not; switch between them and to "All"; assert the table's
columns, the fetch target and that a live update for the inactive schema is
not applied.

### Requirement: Switching schema clears row selection

When the active object type changes because a schema-declaring folder was
selected or deselected, `CnIndexPage` SHALL clear any selected rows and
SHALL close a form, delete or copy dialog left open from the previous
schema.

#### Scenario: Selection does not carry across schemas

- **GIVEN** one or more `brpPerson` rows selected
- **WHEN** the user switches to the "Organisations" folder
- **THEN** the selection is empty and mass actions are disabled until new
  rows are selected

#### Scenario: An open dialog closes on switch

- **GIVEN** an edit dialog open for a `brpPerson` row
- **WHEN** the user switches to the "Organisations" folder
- **THEN** the dialog closes rather than showing the `brpPerson` row against
  `kvkCompany` fields

@e2e include Open an edit dialog, switch the active schema folder, assert
the dialog is closed and the selection is empty.

### Requirement: The count line can name the reader's team

An app SHALL be able to register a loader for the reader's team name (`registerMyTeamNameSource`). The board count line
SHALL fill `{myTeam}` with that name, and SHALL leave out a part in square brackets holding `{myTeam}` while the reader
has no team or the name is being read.

#### Scenario: DqTeamwachtrij

- GIVEN `countText` "{shown} of {total} open cases without a handler[ · team {myTeam}] · oldest first"
- AND the reader's team is "Woo en informatie"
- THEN the line reads "7 of 11 open cases without a handler · team Woo en informatie · oldest first"

#### Scenario: A reader in no team

- THEN the line reads "7 of 11 open cases without a handler · oldest first"

### Requirement: The count line can differ per view

CnIndexPage SHALL take `countTextByView`, an object keyed by view (`table`, `cards`, `list`, `board`, `map`) whose
values are count line templates as `countText`. In the board look the count line SHALL use the open view's template when
it names one, else `countText`. A scope's own `countText` SHALL be used before it. A query preset or a saved view that
sets `countText` SHALL set the page's `countTextByView` aside.

#### Scenario: DqWerkbord

- GIVEN the cases page with `countText` "{shown} of {total} open cases in your teams, sorted by deadline" and
  `countTextByView.board` "{shown} of {total} open cases in your teams · board view by status"
- WHEN the board view is open
- THEN the line reads "8 van 48 lopende zaken in uw teams · bordweergave per status"

#### Scenario: DqZaken

- GIVEN the same page with the table open
- THEN the line reads "8 van 48 lopende zaken in uw teams · gesorteerd op termijn"

#### Scenario: A saved view with its own line

- GIVEN the team queue view, whose overrides set `countText`
- WHEN its board view is open
- THEN the line is the view's `countText`, not the page's board line

### Requirement: A facet offers the objects that hold no value

When OpenRegister reports a missing count above zero for a terms facet, the
index sidebar SHALL offer one extra option labelled "No value (N)", and
selecting it SHALL request the objects with `<property>_isnull=true`. The
option SHALL be exclusive: selected together with values, only the
`_isnull` filter is sent.

#### Scenario: the missing option filters on empty values

- **GIVEN** a facet `resultType` with one bucket and `missing: { results: 12 }`
- **WHEN** the sidebar renders its options
- **THEN** the last option reads "No value (12)"
- **AND WHEN** a person selects it
- **THEN** the list request carries `resultType_isnull=true` and no `resultType` value

#### Scenario: nothing missing, no extra option

- **GIVEN** a facet whose missing count is 0 or absent
- **THEN** the sidebar offers only the bucket options

### Requirement: A filter select can pick the quick filter or the order
An index page's `filterSelects` entry with `kind: 'quickFilters'` SHALL draw a select over the page's quick filters
that shows the quick filter in force and picks one; an entry with `kind: 'sort'` SHALL draw a select over its
declared orders that shows the order in force and sorts by one. Neither SHALL offer All. Entries without `kind` SHALL
behave as before.

#### Scenario: Status select mirrors the state tabs
- GIVEN quick filters Open (default) and Completed and `filterSelects: [{ kind: 'quickFilters', label: 'Status' }]`
- WHEN the page renders
- THEN the toolbar draws "Status:" with the options Open and Completed and Open chosen
- WHEN the reader chooses Completed
- THEN the Completed quick filter is in force and the list fetches with its filter

#### Scenario: Sort select applies an order
- GIVEN `filterSelects: [{ kind: 'sort', label: 'Sort', options: [{ value: 'deadline', label: 'Deadline' }, { value: 'newest', label: 'Newest', order: '-createdAt' }] }]` on a list sorted by deadline ascending
- WHEN the page renders
- THEN the toolbar draws "Sort:" with Deadline chosen and no All option
- WHEN the reader chooses Newest
- THEN the list sorts by createdAt descending and the select shows Newest

#### Scenario: A page without kind entries is unchanged
- GIVEN no `filterSelects` entry with a `kind`
- THEN the toolbar draws exactly what it drew before

### Requirement: A group heading can name what its record carries

When a groups pane reads its tree from records, the heading of the selected group SHALL add one part per
`folderSidebar.headingParts` entry whose field the group's record carries, after its parent and its count. A part with
`format: "user"` SHALL name the user by display name. A field that is empty SHALL add nothing.

#### Scenario: DqAfdelingen

- **GIVEN** Team Vergunningen's record names its team lead `lars`
- **THEN** the heading reads "Vergunningen" over "Fysiek domein · 18 medewerkers · teamleider Lars de Koning"

### Requirement: A folder scope without a pane

With `folderSidebar.pane: false` CnIndexPage SHALL NOT draw the folder pane, and SHALL still select the folder named by the deep-link filter on `filterField` and apply that folder's scope (title, count line, add label, columns and the other scope keys). Without the key the pane SHALL render as before.

#### Scenario: Klachten from the Cases list

- **GIVEN** a Cases index with `folderSidebar: { source: "register", filterField: "caseType", pane: false }` opened at `/cases?caseType=<klacht>`
- **WHEN** it renders
- **THEN** no folder pane shows, and the list carries the title "Klachten" and the count line of the Klachten case type

### Requirement: A count value can ignore the user's filters and fill the footer note

A `countValues` entry with `unfiltered: true` MUST be read under the page's own `filter` only, without the active filters. The board footer note MUST fill `countValues` tokens (`{name}` or `{name|format}`) as the count line does; a value not read yet leaves its token empty.

#### Scenario: The footer names the whole list

@e2e exclude a token filled from a mocked aggregate; asserted by tests/components/CnIndexPageCountValues.spec.js.
- **WHEN** an event's registrations list filters on street Lindelaan, with `countValues: { allRegistrations: { metric: "count", unfiltered: true } }` and the footer note "{allRegistrations} registrations in total"
- **THEN** the count is read under the event filter alone and the footer reads "73 registrations in total" after "5 of 11"

## Complete Props Reference

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `title` | String | *required* | Page title |
| `description` | String | `''` | Description below title |
| `showTitle` | Boolean | `false` | Show inline page header (vs sidebar) |
| `icon` | String | `''` | MDI icon name override |
| `schema` | Object | `null` | JSON Schema for column/field generation |
| `columns` | Array | `[]` | Manual column definitions (overrides schema) |
| `objects` | Array | `[]` | Row/card data array |
| `pagination` | Object | `null` | `{ page, pages, total, limit }` |
| `loading` | Boolean | `false` | Shows loading indicator |
| `selectable` | Boolean | `true` | Enable row/card selection |
| `selectedIds` | Array | `[]` | Externally controlled selection |
| `viewMode` | String | `'table'` | `'table'` or `'cards'` |
| `sortKey` | String | `null` | Active sort column key |
| `sortOrder` | String | `'asc'` | `'asc'` or `'desc'` |
| `rowKey` | String | `'id'` | Unique row identifier property |
| `excludeColumns` | Array | `[]` | Column keys to exclude |
| `includeColumns` | Array | `null` | Column keys to include (whitelist) |
| `columnOverrides` | Object | `{}` | Per-column config overrides |
| `actions` | Array | `[]` | App-provided row action definitions |
| `emptyText` | String | `'No items found'` | Text for empty state |
| `rowClass` | Function | `null` | `(row) => string` for row CSS classes |
| `addLabel` | String | `''` | Override Add button label |
| `inlineActionCount` | Number | `2` | Max inline row action buttons |
| `showMassImport` | Boolean | `true` | Show mass Import button |
| `showMassExport` | Boolean | `true` | Show mass Export button |
| `showMassCopy` | Boolean | `true` | Show mass Copy button |
| `showMassDelete` | Boolean | `true` | Show mass Delete button |
| `massActionNameField` | String | `'title'` | Property for item name display in dialogs |
| `exportFormats` | Array | `[{ id: 'excel', label: 'Excel (.xlsx)' }, { id: 'csv', label: 'CSV (.csv)' }]` | Export format options |
| `importOptions` | Array | `[]` | Import option definitions |
| `showFormDialog` | Boolean | `true` | Enable built-in form dialog |
| `useAdvancedFormDialog` | Boolean | `false` | Use CnAdvancedFormDialog instead of CnFormDialog |
| `showEditAction` | Boolean | `true` | Show Edit row action |
| `showCopyAction` | Boolean | `true` | Show Copy row action |
| `showDeleteAction` | Boolean | `true` | Show Delete row action |
| `excludeFields` | Array | `[]` | Field keys to exclude from form dialog |
| `includeFields` | Array | `null` | Field keys to include in form (whitelist) |
| `fieldOverrides` | Object | `{}` | Per-field config overrides for form dialog |
| `showViewToggle` | Boolean | `true` | Show table/card view toggle |
| `store` | Object | `null` | Pinia store for automatic save integration |
| `objectType` | String | `''` | Object type slug for store integration |

## Complete Events Reference

| Event | Payload | Description |
|-------|---------|-------------|
| `@add` | `void` | Add button clicked (backward compat, only if listener attached) |
| `@create` | `object` (formData) | Form dialog create confirmed |
| `@edit` | `object` (formData with id) | Form dialog edit confirmed |
| `@delete` | `string` (item ID) | Single delete confirmed |
| `@copy` | `{ id, newName }` | Single copy confirmed |
| `@mass-delete` | `string[]` (IDs) | Mass delete confirmed |
| `@mass-copy` | `object` ({ ids, pattern }) | Mass copy confirmed |
| `@mass-export` | `object` ({ ids, format }) | Mass export confirmed |
| `@mass-import` | `object` (import data) | Mass import confirmed |
| `@refresh` | `void` | Refresh button clicked |
| `@row-click` | `object` (row) | Table row or card clicked |
| `@sort` | `{ key, order }` | Column sort changed |
| `@page-changed` | `number` (page) | Pagination page changed |
| `@page-size-changed` | `number` (size) | Pagination page size changed |
| `@select` | `string[]` (IDs) | Selection changed |
| `@action` | `{ action, row }` | Row action triggered |
| `@view-mode-change` | `string` (mode) | View mode toggled |

## Complete Slots Reference

| Slot | Scope | Description |
|------|-------|-------------|
| `#form-dialog` | `{ item, schema, close }` | Replace entire form dialog |
| `#delete-dialog` | `{ item, close }` | Replace entire delete dialog |
| `#copy-dialog` | `{ item, close }` | Replace entire copy dialog |
| `#form-fields` | `{ fields, formData, errors, updateField }` | Replace form content inside CnFormDialog |
| `#import-fields` | `{ file }` | Extra fields in import dialog |
| `#empty` | -- | Custom empty state content |
| `#card` | `{ object, selected }` | Custom card template for card view |
| `#row-actions` | `{ row }` | Custom row actions (replaces CnRowActions) |
| `#column-{key}` | `{ row, value }` | Custom cell renderer for a specific column |
| `#mass-actions` | `{ count, selectedIds }` | Extra mass action buttons |
| `#action-items` | -- | Extra action bar overflow menu items |
| `#header-actions` | -- | Extra header action buttons |

## Sub-Components Used

CnPageHeader, CnActionsBar, CnIcon, CnDataTable, CnCardGrid, CnPagination, CnRowActions, CnMassDeleteDialog, CnMassCopyDialog, CnMassExportDialog, CnMassImportDialog, CnDeleteDialog, CnCopyDialog, CnFormDialog, CnAdvancedFormDialog

## Consumer App Usage Patterns

**OpenRegister (RegistersIndex):** Uses `#form-fields` for custom form, `#action-items` for Import/View APIs/Warmup Cache, `#card` for RegisterSchemaCard, `#column-*` for 4 custom columns, `#row-actions` for 8 custom actions including Publish/Depublish/Download OAS. Disables all built-in row actions and mass actions. Uses `rowClass` for managed register borders. Calls `openFormDialog(row)` programmatically from custom Edit action.

**Pipelinq (ContactList):** Minimal usage with `useListView` composable. Uses `@add` for navigation-based creation. Single `#column-client` slot for linked client name. Sort and pagination wired via composable.

**Dossiq (CaseList):** Uses `@add` to open custom CaseCreateDialog. Multiple `#column-*` slots for case ID, case type name resolution, QuickStatusDropdown, and deadline countdown. Uses `rowClass` for overdue case red borders. Composable-driven with `defaultSort`.

## Standards & References

- **Vue 2 Options API** -- Component uses standard Options API pattern
- **Nextcloud Vue** -- Leverages NcButton, NcLoadingIcon, NcEmptyContent from `@nextcloud/vue`
- **Schema-driven** -- Uses `columnsFromSchema()`, `fieldsFromSchema()` from `src/utils/schema.js`
- **CSS** -- `cn-index-page` prefix, Nextcloud CSS variables, styles in `src/css/index-page.css`
- **Translation** -- All user-visible text configurable via props with English defaults
- **WCAG AA** -- Table headers via CnDataTable, keyboard-accessible row actions via CnRowActions, dialog focus management inherited from Nextcloud Vue's NcDialog
- **Two-phase dialog pattern** -- All dialogs follow confirm-then-result pattern per `dialog-system/spec.md`
