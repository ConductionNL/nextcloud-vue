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

CnIndexPage SHALL auto-generate row actions (View, Edit, Copy, Delete) based on the `show*Action` props, which all default to true outside a named `entitySource` page. App actions SHALL precede built-in actions unless built-ins are placed explicitly with `builtin:*` placeholders. Row actions MUST be rendered via CnRowActions in both table and card views.

#### Scenario: Default row actions

- **GIVEN** `showViewAction=true`, `showEditAction=true`, `showCopyAction=true`, `showDeleteAction=true` (all defaults)
- **AND** `actions` contains no `builtin:*` placeholder
- **WHEN** CnIndexPage renders row actions
- **THEN** `mergedActions` MUST contain, in order: any app-provided `actions`, then View, Edit, Copy, Delete
- **AND** View icon MUST be Eye
- **AND** Edit icon MUST be Pencil
- **AND** Copy icon MUST be ContentCopy
- **AND** Delete icon MUST be TrashCanOutline with `destructive: true`

#### Scenario: View action appears by default

- **GIVEN** NO `@row-click` listener is attached
- **AND** `showViewAction` is not passed
- **WHEN** CnIndexPage computes `defaultActions`
- **THEN** the View action MUST be included
- **AND** it MUST be left out only when `showViewAction` is false, or on a named `entitySource` page that does not pass `showViewAction`

#### Scenario: Disabling individual row actions

- **GIVEN** `showEditAction=false` AND `showDeleteAction=false`
- **WHEN** CnIndexPage renders row actions
- **THEN** only the View and Copy actions MUST appear among the built-ins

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

### Requirement: A folder scope without a pane follows the list's filter

With `folderSidebar.pane: false`, CnIndexPage SHALL take the scope from the list's own filter on `filterField` whenever it changes, not only from the deep link it opened with: one value selects that folder and applies its scope, and no value or several values select no folder, so the page's own columns, title and sort return. Since no pane names the scope, its filter SHALL stay a chip on the Active line, where removing it clears the scope. A drawn pane SHALL NOT be moved by the list's filter.

#### Scenario: All cases narrowed to one case type (dossiq#5321)

@e2e exclude asserted by tests/components/CnIndexPageFolderPaneOff.spec.js; the dossiq Cases list covers it live.
- **GIVEN** a Cases index with `folderSidebar: { source: "register", filterField: "caseType", pane: false }` and no case type filter
- **WHEN** the person picks Woo-verzoek under Filter → Case type
- **THEN** the list switches to the Woo-verzoek case type's `x-index` columns and title, and a Case type chip shows on the Active line
- **WHEN** the person removes that chip
- **THEN** the standard columns and title return

### Requirement: A scope can show a column for a field of the type it picks

With `folderSidebar.fieldColumns: { element, nameKey?, valueKey? }`, a scope column the page does not declare SHALL NOT be dropped: it SHALL be shown as a field of the picked type, labelled by the scope entry's `label` (else its key), not sortable, each cell reading the row's `element` list entry whose `nameKey` (default `name`) equals the column key and showing its `valueKey` (default `value`); a row without that entry shows an empty cell. Without `fieldColumns` such a column SHALL still be dropped. CnDataTable SHALL read a column's `fromList: { element, match, value? }` that way.

#### Scenario: Welstandsgebied in the list of one case type (dossiq#6402)

@e2e exclude asserted by tests/utils/scopeListLayout.spec.js and tests/components/CnDataTableFromList.spec.js; dossiq covers it live.
- **GIVEN** a Cases index with `folderSidebar.fieldColumns: { element: "properties" }` and a case type whose `x-index.columns` names `welstandsgebied`
- **WHEN** that case type is picked
- **THEN** the list shows a Welstandsgebied column with each case's answer from its `properties`

### Requirement: A count value can ignore the user's filters and fill the footer note

A `countValues` entry with `unfiltered: true` MUST be read under the page's own `filter` only, without the active filters. The board footer note MUST fill `countValues` tokens (`{name}` or `{name|format}`) as the count line does; a value not read yet leaves its token empty.

#### Scenario: The footer names the whole list

@e2e exclude a token filled from a mocked aggregate; asserted by tests/components/CnIndexPageCountValues.spec.js.
- **WHEN** an event's registrations list filters on street Lindelaan, with `countValues: { allRegistrations: { metric: "count", unfiltered: true } }` and the footer note "{allRegistrations} registrations in total"
- **THEN** the count is read under the event filter alone and the footer reads "73 registrations in total" after "5 of 11"

### Requirement: Generated quick filters count as the list

Quick-filter tabs made from a field's values (`quickFiltersFrom`) SHALL be counted as declared tabs are: within the
active filters, with the list's own request. The grouped count MAY show until that count arrives.

#### Scenario: DqTeamwachtrij

- GIVEN the team queue of the reader's team with 3 unassigned cases, all Woo-verzoek
- THEN "Alle typen" reads 3 and "Woo-verzoek" 3

### Requirement: A groups pane can read its tree from records

A `groups` folder pane with `parentsFrom: { register, schema, groupField?, parentField? }` SHALL list the Nextcloud
groups the records name in `groupField` (default `group`), each nested under the group in `parentField` (default
`parent`). A parent value that is the id of another record SHALL be read as that record's group. Groups no record names SHALL NOT be listed. When the records cannot be read, or no record names a group, the pane SHALL list every group
flat, as without the option.

#### Scenario: DqAfdelingen

- **GIVEN** department records Gemeente Zuiddrecht, Fysiek domein (under it) and Vergunningen (under Fysiek domein)
- **WHEN** the departments page opens
- **THEN** the pane draws Vergunningen under Fysiek domein under Gemeente Zuiddrecht, and no other group

### Requirement: The groups pane reads every group

The groups folder source SHALL read `cloud/groups/details` page after page until a page is not full, so no group the reader may list is left out.

#### Scenario: 238 groups
- GIVEN 238 groups at 200 per page
- THEN two pages are read and all 238 groups are listed

### Requirement: A sidebar scope may declare its own list layout

The manifest v2 schema SHALL accept optional `columns`, `defaultSort` and
`searchFields` on a `folderSidebar` scope entry. `columns` SHALL accept the
same shapes as `config.columns`. A scope without the keys SHALL validate as
before.

#### Scenario: Scope with columns validates

- **GIVEN** a scope entry with `columns: ["identifier", "deadline"]` and `defaultSort: { key: "deadline", order: "asc" }`
- **WHEN** the manifest is validated
- **THEN** validation passes

#### Scenario: Unknown column key is refused

- **GIVEN** a scope entry whose `columns` names a key the page schema does not define
- **WHEN** the manifest is validated
- **THEN** validation fails and the message names the scope id and the key

@e2e exclude schema and validator change, unit-tested via jest, no browser surface.

### Requirement: The active scope drives columns, sort and search

When the active `folderSidebar` scope declares `columns`, `defaultSort` or
`searchFields`, `CnIndexPage` SHALL use them in place of the page values.
Changing scope SHALL re-render the header and refetch with the scope's sort.
A scope without the keys SHALL fall back to the page values.

#### Scenario: Switching scope changes the header

- **GIVEN** an index page with page columns `[title, status]` and a scope "permit" with columns `[identifier, requester, deadline]`
- **WHEN** the user selects the "permit" folder
- **THEN** the table header shows identifier, requester and deadline and the fetch carries the scope's sort

#### Scenario: Scope without keys inherits

- **GIVEN** a scope "complaint" with no `columns`
- **WHEN** the user selects it
- **THEN** the table header shows title and status

#### Scenario: Search is limited to the scope's fields

- **GIVEN** a scope with `searchFields: ["identifier", "requester"]`
- **WHEN** the user searches "Jansen"
- **THEN** the request carries those two fields as the search fields

@e2e include Render an index page with two sidebar scopes, one with columns; click each folder; assert the header cells and the query of the fetch.

### Requirement: A schema-derived folder reads its layout from the row

When `folderSidebar` derives its folders from rows of a schema, a row carrying
`x-index.columns`, `x-index.defaultSort` or `x-index.searchFields` SHALL supply
those values for its folder. A value declared on the folder entry itself SHALL
win over the row value.

#### Scenario: Case type row carries its columns

- **GIVEN** folders derived from `caseType` rows and a row "permit" with `x-index.columns: ["identifier", "location"]`
- **WHEN** the user selects the "permit" folder
- **THEN** the table header shows identifier and location

#### Scenario: Declared folder wins

- **GIVEN** the same row and a folder entry for "permit" declaring `columns: ["identifier"]`
- **WHEN** the user selects it
- **THEN** the table header shows identifier only

@e2e include Seed a caseType row with `x-index.columns`; render the derived sidebar; select the folder; assert the header.

### Requirement: The count line can say what the selected quick filter does

CnIndexPage SHALL take `countSuffixByFilter`, an object keyed by quick filter tab id or label, whose values are texts.
While a tab is selected whose `countSuffix`, or whose entry in `countSuffixByFilter` (by id, then by label), is a
non-empty text, the count line SHALL end with a middle dot and that text, through the host translate function. A tab's
own `countSuffix` SHALL come first. With several tabs selected, each selected tab's text SHALL be added in tab order.
An empty count line, a tab without a text, and a page without the key SHALL leave the count line as it is.

#### Scenario: The unassigned lens

- **GIVEN** `countSuffixByFilter: { "unassigned": "longest waiting first" }` and a lens with id `unassigned`
- **WHEN** the lens is selected and the count line reads "12 of 40"
- **THEN** the line reads "12 of 40 · longest waiting first"

#### Scenario: The All tab

- **GIVEN** the same page
- **WHEN** the All tab is selected
- **THEN** the line reads "12 of 40"

### Requirement: The count line can differ while a filter narrows the list

An index page with `countTextFiltered` SHALL show that template as its count line while a filter narrows the list: an
active filter with a value (from the address, the side panel or a filter strip) or a selected quick filter tab that
carries a filter. The template SHALL take the `countText` tokens (`{shown}`, `{total}`, the `countValues` names) in
either look, and a count value SHALL be read under the same filters, the address's included. Without a filter, or
without `countTextFiltered`, the count line SHALL stay as it was.

#### Scenario: The readers of one sending

- **GIVEN** an index page over messages with `countTextFiltered: "{read} of {total} read"` and the count value `read` (`{ metric: "count", filter: { read: true } }`)
- **AND** 24 messages share `sendingRef` `letter-5b`, 18 of them read
- **WHEN** a staff member opens the page with `?sendingRef=letter-5b`
- **THEN** the count line reads "18 of 24 read"

#### Scenario: The whole list

- **GIVEN** the same page
- **WHEN** a staff member opens it without a filter
- **THEN** the count line is the page's own line, not "{read} of {total} read"

### Requirement: The count line can name sums and values

An index page in the board look SHALL fill a count-line token that names a `countValues` entry with that value in its
format, SHALL read a sum entry under the list's active filters and read it again when they change, and SHALL leave a
token empty while its value is unknown.

#### Scenario: The lead pipeline

- **GIVEN** `countText: "{shown} van {total} open leads · {pipeline|currency:EUR} in de pijplijn"` and
  `countValues: { pipeline: { metric: "sum", field: "value" } }`
- **WHEN** the open leads of the sales pipeline sum to 509928
- **THEN** the line reads "15 van 15 open leads · € 509.928 in de pijplijn"

#### Scenario: An endpoint value that follows the filters

- **GIVEN** `countValues: { weighted: { endpoint: "/apps/pipelinq/api/analytics/commercial", path: "weightedForecast", followFilters: true } }`
- **WHEN** the list filters on `pipeline = p-sales`
- **THEN** the endpoint is asked with `filter[pipeline]=p-sales`

### Requirement: An index page's counts come from the list request

An index page SHALL count its quick-filter tabs, saved views and filter-strip pills with the same list request the list
sends (the list endpoint's total), never an aggregation endpoint, so a chip's number equals the list's total for that
chip.

#### Scenario: DqZaken

- GIVEN the Cases list on its All lens
- THEN the "Alles" chip reads the same number as the list's total

### Requirement: An index page can open with removable default filters

With `defaultFilters` CnIndexPage SHALL start its active filters from them when the route query names no filter and no
saved view. They SHALL be fetched and shown on the Active line like any active filter, and removing their chip or
"Clear all" SHALL remove them. A route query that names a filter or a saved view SHALL win over the defaults.

#### Scenario: DqContracten

- **GIVEN** the Contracts page with `defaultFilters: { status: ["active", "ending", "renewal-decision", "termination-decision"] }`
- **WHEN** it opens at `/procurement/contracts`
- **THEN** the list shows the running contracts and the Active line has one Status chip
- **WHEN** the person clicks "Alles wissen"
- **THEN** every contract shows

### Requirement: An index page can list rows from an app endpoint

With `entitySource: "endpoint"`, CnIndexPage SHALL fetch `sourceConfig.url` (an app path) with the reader's session and
list the rows at `sourceConfig.rowsPath` (default `results`, or the body when it is an array). The other `sourceConfig`
keys and the active quick filter's filter SHALL be sent as query parameters. A failed request SHALL leave no rows.
Without an explicit `sourceConfig.url`, including when the page config arrives in its place, the page SHALL make no
request and SHALL log one console error naming the page.

#### Scenario: The postvak

- **GIVEN** `entitySource: "endpoint"`, `sourceConfig: { url: "/apps/dossiq/api/postvak" }` and a quick filter
  `{ label: "Geen zaak", filter: { match: "none" } }`
- **WHEN** the reader picks "Geen zaak"
- **THEN** the page fetches `/apps/dossiq/api/postvak?match=none` and lists its `results`

#### Scenario: No sourceConfig

- **GIVEN** an endpoint page that sets no `sourceConfig`, so the renderer hands over the page config
- **THEN** no request is made, the list is empty and the console names the page and the missing url

### Requirement: An endpoint index says a refusal, searches on the server and shows a note from the answer

An index page with `entitySource: "endpoint"` SHALL send its search term as `sourceConfig.searchParam` when one is declared. A load the endpoint refuses with 403 SHALL show the endpoint's `message` (else `refusedText`, else a library sentence) in place of the rows, the search and the quick filters. Any other failed load SHALL show the error state. A declared `notePath` SHALL be read off the answer and shown above the rows in the `noteText` sentence.

#### Scenario: A reader without the role opens the log

- **WHEN** the endpoint answers 403 with `{ "message": "You do not have the intake role" }`
- **THEN** the page shows that sentence and no table, search or tabs

#### Scenario: Search by sender

- **WHEN** `sourceConfig.searchParam` is `sender` and the reader types `a@b.nl`
- **THEN** the endpoint is asked with `sender=a@b.nl`

#### Scenario: The order the filters ran in

- **WHEN** `notePath` is `filterOrder`, `noteText` is `Filters run in this order: {value}` and the answer holds `["blocked-sender", "auto-reply"]`
- **THEN** the page shows "Filters run in this order: blocked-sender, auto-reply" above the rows

### Requirement: An endpoint index reports its total

An index page with `entitySource: "endpoint"` SHALL report the total of its last loaded answer, read at `sourceConfig.totalPath` (`total` by default), else the number of rows the answer held, so the page's count line and footer note show as on any other index page. A refused load, or a page without a `sourceConfig.url`, SHALL report 0.

#### Scenario: A portal administrator's narrowed Portals list

- **WHEN** the endpoint answers `{ "results": [two portals], "total": 2 }` on a board-look page with `countText` "{shown} of {total} portals"
- **THEN** the page says "2 of 2 portals" and shows its footer note

#### Scenario: The answer names no total

- **WHEN** the endpoint answers a bare array of three rows
- **THEN** the total is 3

#### Scenario: A refused load

- **WHEN** the endpoint answers 403
- **THEN** the total is 0

### Requirement: An index page can list Nextcloud groups and their members

With `folderSidebar.source: "groups"` the folder pane SHALL list Nextcloud groups with their member counts, picked,
ordered and nested by `folderSidebar.groups` when given. With `entitySource: "users"` the list SHALL show the members of
the selected group with function, roles, e-mail and today: an out-of-office period that runs now as "Absent until
<date>", else the user status message, else present or away.

#### Scenario: Vergunningen

- **GIVEN** groups Fysiek domein (96) and Vergunningen (18) nested under it, and Vergunningen selected
- **THEN** the tree shows both with their counts
- **AND** Sanne, out of office until 14 October, reads "Absent until 14 Oct"; Jamal, away with the message "Buiten",
  reads "Buiten"; Lars, online, reads "Present"

### Requirement: A header export is drawn only when it can export

On an index page with an `entitySource`, a header button with `action: "export"` SHALL be drawn only when it carries `run` (the id of a `headerActions` entry) or the page has a `@mass-export` listener. With `run`, pressing it SHALL run that header action instead of the export dialog. A page listing OpenRegister objects SHALL keep its Export as before.

#### Scenario: The team queue

- **GIVEN** an index page with `entitySource: "endpoint"` and `headerButtons: [{ action: "export" }, { action: "add", variant: "primary" }]`, and no `@mass-export` listener
- **WHEN** it renders
- **THEN** only the Add button is drawn

### Requirement: The header note can read a value from an endpoint
An index page with `headerMetaSource` MUST read that endpoint (the request grammar of a widget's `endpointSource`) and fill `{source}` in `headerMeta` with the string or number it answers at `responsePath`. While it reads, after a failed read, or when the value is empty or not a string or number, the note MUST be left out.

#### Scenario: The groups list says when it was last synced
- GIVEN learniq's groups list with `headerMeta: "{source}"` and `headerMetaSource: { url: "/apps/learniq/api/cohorts/sync-line", responsePath: "line" }`
- AND the endpoint answers `{ line: "Bijgewerkt uit Magister om 07.00, 3 wijzigingen" }`
- WHEN the list opens
- THEN the header note reads "Bijgewerkt uit Magister om 07.00, 3 wijzigingen"

#### Scenario: No synced groups
- GIVEN the endpoint answers `{ line: "" }`
- WHEN the list opens
- THEN no header note is shown

### Requirement: A held default filter stays under a link's own filters

With `heldDefaultFilters` CnIndexPage SHALL add each listed `defaultFilters` key to the filters a route query names,
unless the query names that key itself. A route query that names a saved view SHALL keep the saved view's filters only.
`defaultFilters` keys that are not listed SHALL give way to the query's filters as before.

#### Scenario: DqWerkbord from a case-type link

- **GIVEN** the Cases page with `defaultFilters: { isFinalStatus: false, assignedGroup: "@myTeam" }` and `heldDefaultFilters: ["isFinalStatus"]`
- **WHEN** it opens at `?caseType=woo&assignedGroup=team-woo`
- **THEN** the list asks for open cases of that case type and team only, and no closed case shows

#### Scenario: A link that asks for closed cases

- **GIVEN** the same page
- **WHEN** it opens at `?caseType=woo&isFinalStatus=true`
- **THEN** the list asks for the closed cases of that case type

### Requirement: Default filters can wait for an app-config value

An index page SHALL apply a default filter that names an app-config value (`@config.<key>?`) once that value arrives,
when the list still shows the defaults it opened with, and SHALL NOT replace a filter the person set or one from the
address.

#### Scenario: The default pipeline

- **GIVEN** `defaultFilters: { pipeline: "@config.defaultPipeline?" }` and an app config without `defaultPipeline`
- **WHEN** the host sets `defaultPipeline` to the sales pipeline
- **THEN** the list filters on that pipeline and shows it as a removable chip

### Requirement: A marker can take its colour from a field

With `mapConfig.markerColor: { field, colorMap?, source?, default? }` CnIndexPage SHALL colour each marker by the row's `field`. Without `source` the value SHALL be looked up in `colorMap`. With `source` the value SHALL be read as a reference, and the referenced row's `source.colorField` SHALL be the colour, or the key `colorMap` maps to one. A value nothing maps to SHALL get `default`, else the map's own colour.

#### Scenario: Cases coloured by their status type

- **GIVEN** `markerColor: { field: "status", source: { schema: "statusType", colorField: "colour" }, colorMap: { "blue": "#0b71ab" } }` and a case whose status references a status type with `colour: "blue"`
- **WHEN** the map view renders
- **THEN** that case's marker is drawn in `#0b71ab`

### Requirement: The map can plot every matching row

With `mapConfig.plotAll` (`true` for 500, or a number) CnIndexPage SHALL load the rows that match the filters at that page size while the map view is open, and SHALL restore the previous page size when the reader leaves the map. When more rows match than were loaded, a note under the map SHALL say how many are shown of how many.

#### Scenario: More cases than the limit

- **GIVEN** `plotAll: 500` and 620 cases that match the filters
- **WHEN** the map view opens
- **THEN** 500 rows are loaded and the note says the map shows the first 500 of 620

### Requirement: The map can say how many rows it placed

With `mapConfig.count` CnIndexPage SHALL draw a line under the map with the number of rows it placed and the number that match: "Showing {located} of {total} located" for `true`, or the configured template through the host's translate.

#### Scenario: Two of three cases have a location

- **GIVEN** `count: true` and three matching rows, two of them with a geometry
- **WHEN** the map view renders
- **THEN** the line reads "Showing 2 of 3 located"

### Requirement: An index page notice can sit under the list card

With `notice.placement: 'page'` CnIndexPage SHALL draw the notice once, after the list body and outside the list card.
Without a placement it SHALL draw the notice inside the list, under the rows, as before.

#### Scenario: DqContracten

- **GIVEN** the Contracts page with `notice: { text: "Renewing and terminating are decisions ...", placement: "page" }`
- **THEN** the notice is drawn under the table card, not inside it

### Requirement: An index page can filter on a field with a select before the search

An index page MAY declare `filterSelects`. Each entry MUST draw one select reading "<label>: <All>" before the search
field, after the segment switch. Choosing a value MUST set the page filter on the entry's field; choosing All MUST
take it off. The options MUST be the declared ones, else the field's schema enum, else the records the field
references by their label field. Without `filterSelects` the page MUST draw no select and fetch no options.

#### Scenario: Inês narrows her cases to one case type

- GIVEN the case list declares `filterSelects: [{ field: "caseType", label: "Case type" }]` and `caseType` references
  the case type schema
- WHEN Inês opens the list
- THEN a select reads "Case type: All" with the case types by title
- WHEN she picks Onboarding
- THEN the list fetches with `caseType` set to that case type's id

#### Scenario: All takes the filter off

- GIVEN a filter select with a value chosen
- WHEN the reader picks All
- THEN the list fetches without a filter on that field

#### Scenario: A page without filter selects is unchanged

- GIVEN a page without `filterSelects`
- THEN no select is drawn and no options are fetched

### Requirement: An index page can link its sibling pages as tabs

With `pageTabs`, CnIndexPage SHALL draw a strip of links above the toolbar, one per tab, marking the current route's tab
and showing the count of a tab's `countFrom` list once known. A click SHALL follow the tab on the app's router.

#### Scenario: Privacy

- **GIVEN** tabs "AVG-verzoeken" and "Datalekken", counting 12 and 2 cases
- **THEN** the strip reads "AVG-verzoeken 12 | Datalekken 2" with the current page's tab marked

### Requirement: An index page can show a notice under its list

With `notice`, CnIndexPage SHALL draw its translated text as a note card under the list in its `variant` (info by
default). Without text it SHALL draw nothing.

#### Scenario: The privacy band

- **GIVEN** `notice: { text: "Een AVG-verzoek is een zaak met een behandelaar ...", variant: "info" }`
- **THEN** the band shows under the table

### Requirement: The quick-filter placement can differ per view

With `quickFilterPlacementByView` an index page SHALL use the placement named for the current view mode, and
`quickFilterPlacement` in a view it does not name.

#### Scenario: dossiq's case list

- **GIVEN** `quickFilterPlacementByView: { board: "toolbar", map: "toolbar" }`
- **WHEN** the map view shows
- **THEN** the chips sit on the toolbar row beside the Filter button
- **WHEN** the table view shows
- **THEN** the chips sit as `quickFilterPlacement` places them

### Requirement: Quick filters can come from a field's values

With `quickFiltersFrom` and no `quickFilters`, CnIndexPage SHALL draw an "All" tab and one tab per distinct value of the
field within the page filter, ordered by count, each with its count; a tab filters the list on its value. With `register`
and `schema` each tab SHALL show the referenced record's label. A failed request SHALL draw no tabs.

#### Scenario: The team queue

- **GIVEN** a queue with 4 Woo requests, 3 permits and 2 objections and
  `quickFiltersFrom: { field: "caseType", register: "dossiq", schema: "caseType", labelField: "title", allLabel: "Alle typen" }`
- **THEN** the tabs read "Alle typen 9", "Woo-verzoek 4", "Omgevingsvergunning 3", "Bezwaar 2"

### Requirement: A reference column renders a label field

A column object over a `$ref` property SHALL accept `labelField` and `link`.
`CnIndexPage` SHALL resolve the referenced objects in one batch per schema per
page of rows and SHALL render `labelField`, else the referenced schema's title
field, else the id in mono. Rows SHALL render before labels arrive. With
`link: true` the label SHALL link to the referenced object's detail page when
the manifest declares one.

#### Scenario: Case title instead of uuid

- **GIVEN** a Tasks index with column `{ key: "case", labelField: "title" }` and ten tasks over three cases
- **WHEN** the page renders
- **THEN** one request fetches the three cases and each row shows its case title

#### Scenario: Deleted reference falls back

- **GIVEN** a task whose `case` points at a deleted object
- **WHEN** the page renders
- **THEN** that cell shows the id in mono and the other rows show titles

#### Scenario: Linked label

- **GIVEN** `{ key: "case", labelField: "title", link: true }` and a declared case detail page
- **WHEN** the page renders
- **THEN** the cell is a link to that case's detail route

@e2e include Render the Tasks index with a `labelField` column; assert the cell text is the case title and the link target; assert one batched request.

### Requirement: Filters on a reference column show labels

A filter facet or quick filter over a reference column SHALL list the
referenced objects by label and SHALL filter by id. A label column SHALL be
sortable only when the store can sort the extended field; otherwise its header
SHALL render unsortable.

#### Scenario: Requester facet

- **GIVEN** a Cases index with a reference column `requester` and a facet on it
- **WHEN** the facet opens
- **THEN** it lists requester names, and choosing one filters the list by that requester's id

#### Scenario: Unsortable when the store cannot

- **GIVEN** a store that cannot sort by an extended field
- **WHEN** the header renders
- **THEN** the label column header carries no sort control

@e2e include Open the requester facet on the Cases index; pick a name; assert the query carries the id and the rows match.

### Requirement: A row action can open a modal on the row

A row action of `type: "open-modal"` SHALL open its `target` through the app root's `cnOpenModal` with the row as `object` and the row's key as `objectId`, the action's own `props` winning. Without an app root or a target it SHALL fall back to emitting `@action`. An entity-sourced index SHALL read its rows again when `cn:page:refresh` is signalled while it is mounted.

#### Scenario: Restore a deleted record behind a confirm

- **WHEN** a reader picks the row action `{ type: "open-modal", target: "CnActionDialog", props: { config: { confirm: { request: { url: "/apps/app/api/records/@objectId/restore" } } } } }`
- **THEN** CnActionDialog opens on that row, posts on confirm, shows the server's refusal sentence when it is refused, and the list reads its rows again when it succeeded

### Requirement: A preset or a scope sets the list's presentation

A query preset SHALL be able to set `title`, `quickFilters`, `columns`, `cardFields`, `countText`, `searchPlaceholder`,
`footerNote`, `defaultSort`, `viewSwitch`, `addLabel`, `headerButtons`, `breadcrumb`, `headerMeta` and `afterList`. A
folder scope, from its folder entry or its row's `x-index`, SHALL be able to set the same keys other than `columns` and
`defaultSort` (which its list layout resolves). A scope's value SHALL win over the page's, including a value a preset set.

#### Scenario: Klachten as a scope

- **GIVEN** an index page "Alle zaken" whose folder "Klachten" sets `title`, `countText: "{total} klachten"`,
  `addLabel: "Klacht registreren"`, a breadcrumb and a note
- **WHEN** the reader selects "Klachten"
- **THEN** the page reads "Klachten", "7 klachten", the add button reads "Klacht registreren" and the breadcrumb reads
  "Alle zaken / Klachten"
- **AND** selecting another folder without those keys shows the page's own values again

### Requirement: An index page can draw widgets after its list

CnIndexPage SHALL draw `afterList` widget definitions as titled cards after the list, in the listed order, resolved like
`statRow` entries. A preset or a scope SHALL be able to set its own `afterList`.

#### Scenario: A chart under the complaints table

- **GIVEN** a scope with `afterList: [{ id: "per-onderwerp", type: "chart", title: "Klachten per onderwerp" }]`
- **THEN** a card "Klachten per onderwerp" follows the list

### Requirement: The query that chose a preset is not a removable filter

The route query pairs in the matched preset's `match` SHALL be passed to the page as `fixedFilters`, and an active filter
with exactly that key and value SHALL show no removable chip.

#### Scenario: Organisaties

- **GIVEN** a Clients page opened as `?type=organization`, matching a preset with `match: { type: "organization" }`
- **THEN** no "Soort klant: organization" chip shows
- **AND** another active filter still shows its chip

### Requirement: A scope look can be limited to view modes

With `folderSidebar.scopeViews` (a non-empty list of view modes), CnIndexPage SHALL apply the active scope's layout and presentation only while the current view mode is listed; in any other view it SHALL show the page's own columns, title and other presentation keys, and the scope SHALL still filter the rows. Without the key the scope's look SHALL apply in every view.

#### Scenario: The werkbord

- **GIVEN** a cases page with `folderSidebar.scopeViews: ["table", "list"]` opened at `?caseType=<klacht>`
- **WHEN** the reader switches to the board view
- **THEN** the board shows the page's own title and columns, filtered to Klachten

### Requirement: A registered handler can read the search before it is sent

An index page in self-fetch mode MAY name a handler from the app's registry as `config.searchHandler`. Before the list is fetched for a new search term, the page SHALL call the handler with the term, once per term. When it answers an object, the page SHALL send its `search` as `_search` (no `_search` when it is empty or absent), SHALL add its `filters` to the query, and SHALL show its `note` above the list as a status line while that term is searched. When it answers `null`, throws, or the name is not registered, the page SHALL send the term as typed and show no note.

#### Scenario: A phone number becomes a filter

- GIVEN an index page with `config.searchHandler: "phoneSearch"` and a handler that answers `{ filters: { phoneE164: "+31612345678" }, note: "Searching by phone number" }` for `06 1234 5678`
- WHEN the user types `06 1234 5678` in the search box
- THEN the list request carries `phoneE164=+31612345678` and no `_search`
- AND the page shows "Searching by phone number"

#### Scenario: Other text is searched as typed

- GIVEN the same page and a handler that answers `null` for `riolering`
- WHEN the user types `riolering`
- THEN the list request carries `_search=riolering`
- AND no note is shown

#### Scenario: The manifest schema accepts searchHandler

- GIVEN a manifest whose index page config declares `searchHandler: "phoneSearch"`
- WHEN it is validated against the app manifest schema
- THEN it is valid

### Requirement: An index page can search inside attached files

`CnIndexPage` SHALL accept `searchInFiles` (default `false`, manifest
`config.searchInFiles`). When true it SHALL render an "Also search inside
files" switch beside the search box. With the switch on and a non-empty
search term, the list query SHALL carry `_content_search=true`; with the
switch off, or no term, it SHALL NOT. The switch state SHALL be kept in the
route query as `contentSearch=1`. With the switch on, the list footer SHALL
say that file matches are limited to the best 50.

#### Scenario: Finding a permit by a word in its attachment

- **GIVEN** an index page with `searchInFiles: true`
- **WHEN** the user switches on Also search inside files and searches "asbest"
- **THEN** the list request SHALL carry `_search=asbest` and `_content_search=true`
- **AND** the route query SHALL carry `contentSearch=1`

#### Scenario: Off by default

- **GIVEN** an index page without `searchInFiles`
- **WHEN** the user searches
- **THEN** no switch SHALL render and the request SHALL carry no `_content_search`

#### Scenario: No term, no widening

- **GIVEN** the switch on and an empty search box
- **WHEN** the list loads
- **THEN** the request SHALL carry no `_content_search`

@e2e include On an index page with searchInFiles, attach a file containing a unique word to a record; search that word with the switch on; assert the record is listed with "Found in" and the file name.

### Requirement: A row found through a file names the file

A row whose `@self.matchedFile` is set SHALL show "Found in {file}" under its
title, with the file name as plain text and no content from the file. A row
without it SHALL render as today.

#### Scenario: The matching file is named

- **GIVEN** a row with `@self.matchedFile: "Inspectierapport.pdf"`
- **WHEN** the list renders
- **THEN** the row SHALL show "Found in Inspectierapport.pdf"

#### Scenario: A field match shows no line

- **GIVEN** a row without `@self.matchedFile`
- **WHEN** the list renders
- **THEN** no Found in line SHALL render

### Requirement: The search field can sit on the toolbar row

With `searchPlacement: "toolbar"` under the board look, CnIndexPage's actions bar SHALL draw the search field on row 1, before the Filter button and the view switch, taking the room they leave, and SHALL NOT draw it on row 2. The default SHALL keep the search at the start of row 2. Outside the board look the key SHALL change nothing.

#### Scenario: The team queue

- **GIVEN** a board index page with `searchPlacement: "toolbar"`, a filter sidebar and a view switch, 800px wide
- **WHEN** it renders
- **THEN** the search field sits on the Filter button's row, left of it, at least 220px wide

### Requirement: An index page can search several schemas and files

With `entitySource: "search"`, CnIndexPage SHALL search the term over every kind in `sourceConfig.kinds` (OpenRegister
schemas with `_search`, the reader's files with Nextcloud's unified search), list the results with their kind, and draw
an "All" quick filter plus one per kind, each with its count. A kind that fails SHALL not stop the others.

#### Scenario: Zoeken op Lindelaan

- **GIVEN** kinds Zaken (case), Objecten (asset) and Documenten (files) and the term "Lindelaan"
- **THEN** the quick filters read "All 24", "Zaken 9", "Objecten 14", "Documenten 1"
- **AND** picking "Objecten" lists only the objects

### Requirement: A page can put its own controls at the start of the toolbar row

CnIndexPage SHALL offer a `toolbar-start` slot whose content is drawn at the start of the toolbar row, before the
quick-filter chips, also when the page has no quick filters.

#### Scenario: DqAanMijToegewezen

- GIVEN the Assigned to me view fills `toolbar-start` with the team's name chips
- THEN the toolbar row reads "Pieter Jansen (u) 7, Anouk Bakker 9, ..." and then Filter and the view switch

### Requirement: Quick filters can show only on the Active line

With `quickFilterPlacement` (or the current view's `quickFilterPlacementByView` entry) set to `active`, CnIndexPage
SHALL draw no quick-filter tabs, neither in the toolbar nor on a row of their own. A chosen tab with an `activeLabel`
SHALL still show on the Active line and SHALL be removable there.

#### Scenario: DqAanMijToegewezen

- GIVEN the view's one quick filter "Including work you cover" is the default and the placement is `active`
- THEN no tab is drawn and the Active line reads "Actief: [Inclusief werk waarvoor u waarneemt ×] Alles wissen"

### Requirement: A card after the list can show the record a list beside it chose

A card after an index list that declares `selectionFrom` with the id of a choosing record list after the same list SHALL show the record that list chose as its own record: its `@objectId` and `@object.<field>` tokens SHALL read the chosen record, and `{field}` in its title SHALL be filled from it. The card SHALL NOT be drawn while the list has chosen nothing, and SHALL be drawn again for the new record when the choice changes.

#### Scenario: Qualification of the chosen supplier
- **GIVEN** a supplier list with `selects: true` and a card "Kwalificatie: {legalName}" with `selectionFrom` naming it, whose filter reads `supplier: @objectId`
- **WHEN** the list chooses Aannemer Visser B.V.
- **THEN** the card SHALL be titled "Kwalificatie: Aannemer Visser B.V." and read that supplier's qualifications
- **WHEN** the reader then chooses Groenwerk Zuiddrecht
- **THEN** the card SHALL show Groenwerk Zuiddrecht's

#### Scenario: Nothing to choose
- **GIVEN** that page with no suppliers
- **THEN** the qualification card SHALL NOT be drawn

### Requirement: The cards after the list can form a headed section of columns

An index page whose configuration declares `afterListSection` with a title SHALL draw that title as a heading above the cards after the list, with its subtitle under it. With `columns: 'auto'` the cards SHALL stand side by side, each at least 300px wide, wrapping as the width requires. Without `afterListSection` the cards SHALL stack as before.

#### Scenario: The Leveranciers section
- **GIVEN** a contracts page with `afterListSection: { title: "Leveranciers", subtitle: "Het register van leveranciers ...", columns: "auto" }` and three cards after the list
- **THEN** the page SHALL draw the heading Leveranciers with the line under it, and the three cards side by side at 1440px

### Requirement: List counts go out as one request

When a page counts two or more lists through the list endpoint, it SHALL send them as one request to OpenRegister's
batch count endpoint, each filter in the form the list request sends it, and SHALL fall back to one list request per
list when that request fails. A single list SHALL keep its own list request.

#### Scenario: DqZaken saved views and quick filters

- GIVEN the Cases list with 13 saved views and 20 quick filters that carry a count
- WHEN the page loads
- THEN their list-endpoint counts arrive in one `POST /apps/openregister/api/objects/counts`
- AND each number equals the list's total for that filter

#### Scenario: An OpenRegister without the batch endpoint

- GIVEN the batch request answers 404
- THEN every list is counted with its own `_limit=1` list request, as before

### Requirement: An index page's form can carry an eyebrow and a subtitle

CnIndexPage SHALL take `formEyebrow` and `formSubtitle` (page `config.formEyebrow` / `config.formSubtitle`), each a string for both modes or `{ create, edit }`. It SHALL pass the entry for the open mode, through the host `cnTranslate`, as `eyebrow` and `subtitle` to its built-in CnFormDialog or CnAdvancedFormDialog. A row action's own form (another pair) and a page without the props SHALL draw none.

#### Scenario: The create form carries its words

- **GIVEN** `formEyebrow` `{ create: "New", edit: "Edit" }` and a `formSubtitle` string
- **WHEN** the create form opens
- **THEN** the form dialog gets the translated eyebrow "New" and the subtitle

#### Scenario: Without the props nothing is drawn

- **GIVEN** a page without `formEyebrow` and `formSubtitle`
- **THEN** the form dialog draws no eyebrow and no subtitle

### Requirement: Page-Level Header Actions

CnIndexPage SHALL accept an optional `headerActions: Array` prop (and the matching `pages[].config.headerActions[]` manifest key) carrying page-level action items rendered inside CnActionsBar's overflow dropdown. Each item SHALL use the same `{ id, label, icon, handler, route }` shape as the existing row-level `actions[]` so manifest authors and consumers reuse the same mental model. The `handler` string SHALL be dispatched through the same registry pattern (`navigate` / `emit` / `none` / registry name) — but with **no row context**, because the action is page-level.

Header actions SHALL render between the built-in Refresh action and the existing `#action-items` slot, after which the existing built-in mass actions and `#mass-actions` slot continue to render unchanged.

Reserved built-in ids (`refresh`, `import`, `export`, `copy`, `delete`) SHALL be silently dropped from the merged list with a `console.warn` so manifest authors cannot accidentally shadow a built-in.

#### Scenario: Renders headerActions in CnActionsBar overflow

- GIVEN CnIndexPage is mounted with `headerActions: [{ id: 'view-logs', label: 'View logs', icon: 'icon-history' }]`
- WHEN the CnActionsBar overflow dropdown opens
- THEN an `NcActionButton` labelled "View logs" is rendered AFTER the built-in Refresh item
- AND it is rendered BEFORE any `#action-items` slot content
- AND it is rendered BEFORE the mass-action items (Import / Export / Copy selected / Delete selected)

#### Scenario: handler 'navigate' pushes the configured route

- GIVEN `headerActions: [{ id: 'view-logs', label: 'View logs', handler: 'navigate', route: 'SourceLogs' }]`
- WHEN the user clicks "View logs"
- THEN `$router.push({ name: 'SourceLogs' })` is called
- AND `params.id` is NOT included on the push payload (header actions have no row context)
- AND `@header-action({ action: 'view-logs', id: 'view-logs' })` is ALSO emitted (handler-AND-emit, mirroring the row-level pattern)

#### Scenario: handler 'navigate' missing route falls back to emit-only

- GIVEN `headerActions: [{ id: 'broken', label: 'Broken', handler: 'navigate' }]` (no `route`)
- WHEN the user clicks "Broken"
- THEN a `console.warn` is logged once (per page mount) explaining that `handler:"navigate"` requires `route`
- AND `@header-action({ action: 'broken', id: 'broken' })` is emitted to the parent for fallback handling

#### Scenario: handler 'emit' emits @header-action

- GIVEN `headerActions: [{ id: 'open-bulk', label: 'Open bulk', handler: 'emit' }]`
- WHEN the user clicks "Open bulk"
- THEN `@header-action({ action: 'open-bulk', id: 'open-bulk' })` is emitted to the parent
- AND no router navigation occurs

#### Scenario: handler 'none' is silent

- GIVEN `headerActions: [{ id: 'placeholder', label: 'Placeholder', handler: 'none' }]`
- WHEN the user clicks "Placeholder"
- THEN NO `@header-action` event is emitted
- AND no router navigation occurs
- AND no `console.warn` is logged (explicit no-op is valid)

#### Scenario: handler registry name calls the customComponents function

- GIVEN the consumer's `customComponents` map contains a function `openLogsPanel`
- AND `headerActions: [{ id: 'open-logs', label: 'Open logs panel', handler: 'openLogsPanel' }]`
- WHEN the user clicks "Open logs panel"
- THEN `customComponents.openLogsPanel({ actionId: 'open-logs' })` is called
- AND `@header-action({ action: 'open-logs', id: 'open-logs' })` is ALSO emitted to the parent (matches the row-level pattern: handler runs AND event emits, so consumers can wire either)

#### Scenario: Registry name resolves to a non-function

- GIVEN `customComponents: { LogsPanel: SomeVueComponent }`
- AND `headerActions: [{ id: 'open-logs', label: 'Open logs', handler: 'LogsPanel' }]`
- WHEN the user clicks "Open logs"
- THEN a `console.warn` is logged explaining the registry value is not a function
- AND `@header-action({ action: 'open-logs', id: 'open-logs' })` is emitted as fallback

#### Scenario: Unknown registry name falls through to emit-only

- GIVEN `headerActions: [{ id: 'mystery', label: 'Mystery', handler: 'mysteryFn' }]`
- AND `customComponents` does NOT contain `mysteryFn`
- WHEN the user clicks "Mystery"
- THEN `@header-action({ action: 'mystery', id: 'mystery' })` is emitted
- AND NO `console.warn` is logged (silent fall-through matches row-level behaviour)

#### Scenario: Reserved built-in id is dropped

- GIVEN `headerActions: [{ id: 'refresh', label: 'Custom refresh' }]` (collides with built-in Refresh)
- WHEN CnIndexPage computes `mergedHeaderActions`
- THEN the entry is DROPPED from the list passed to CnActionsBar
- AND a `console.warn` is logged once per page mount explaining the reserved id
- AND only the built-in Refresh action is rendered

#### Scenario: Action without handler emits on click (back-compat with row-level)

- GIVEN `headerActions: [{ id: 'plain', label: 'Plain' }]` (no `handler`)
- WHEN the user clicks "Plain"
- THEN `@header-action({ action: 'plain', id: 'plain' })` is emitted
- AND no router navigation occurs

#### Scenario: Existing consumers without headerActions are unchanged

- GIVEN a CnIndexPage mounted WITHOUT a `headerActions` prop
- WHEN CnActionsBar renders
- THEN the overflow dropdown contains only Refresh + `#action-items` slot + (separator) + built-in mass actions + `#mass-actions` slot — identical to the pre-change rendering

#### Scenario: Manifest config.headerActions reaches CnIndexPage

- GIVEN a v2 manifest page `{ id: 'sources', type: 'index', config: { register: 'oc', schema: 'sources', headerActions: [{ id: 'view-logs', label: 'View logs', handler: 'navigate', route: 'SourceLogs' }] } }`
- WHEN CnPageRenderer mounts the page
- THEN CnIndexPage receives `headerActions` containing the manifest entry
- AND the v1 + v2 manifest validators MUST accept this manifest as valid (the new `headerActions` key is enumerated on `pages[].config` referencing the existing `action` $def)

### Requirement: A column can mask its value for display

The `masked` formatter SHALL show all but the last `formatterOptions.visible` (default 4) characters as `*`, at most five
of them, and SHALL leave a value no longer than that unchanged. It SHALL be documented as display only, not an access
control.

#### Scenario: An IBAN

- **GIVEN** a column with `formatter: "masked"` and the value `NL91ABNA0417164300`
- **THEN** the cell reads `*****4300`

### Requirement: A column aggregate can take the highest value

A column `aggregate` with `op: "max"` and `field` SHALL show, per row, the highest `field` among the related objects its
`where` selects, read with one request sorted on `field` descending; with none it SHALL show `zeroLabel`, else a dash.

#### Scenario: Laatste contact

- **GIVEN** `aggregate: { register: "dossiq", schema: "contactmoment", op: "max", field: "meta.at", where: { organisation: "@self.id" } }`
- **THEN** each organisation shows the date of its latest contact moment

### Requirement: A named-source page can open with removable default filters

An index page over a named source SHALL start its sidebar filters from `defaultFilters` when the route query names no
declared filter and no saved view, with `@`-tokens resolved; a range filter is `{ from, to }`. The filters SHALL be sent
to the source and removed with their chip or "Clear all" like any other. A route query that names a filter or a saved
view SHALL win over the defaults.

#### Scenario: DqTaken

- **GIVEN** the Tasks page with `defaultFilters: { dueAt: { from: "@monthStart", to: "@monthEnd" } }`
- **WHEN** it opens at `/tasks` in October
- **THEN** the list shows the tasks due from 1 to 31 October and the Active line reads "Deadline: 1 tot en met 31 oktober"

### Requirement: Refresh reads a named source again

On an index page over a named source, Refresh (the header's Actions menu entry or a `refresh` header button) SHALL read
the source again with the active tab, filters and search, and SHALL emit `refresh` as on a register list.

#### Scenario: DqPostvak

- **GIVEN** the inbox page
- **WHEN** the reader picks Acties, Vernieuwen
- **THEN** the inbox is read again

### Requirement: A quick filter counts within the active filters

A quick-filter tab's count SHALL count the records the list would show with that tab chosen: the page's filter, the
active filters and the tab's own filter (which wins on its field). A saved view's count SHALL stay its own query.

#### Scenario: DqTeamwachtrij

- GIVEN the team queue filtered on team Woo en informatie with 11 unassigned cases
- THEN "Alle typen" reads 11 and each type tab counts that team's cases of its type

### Requirement: Quick filters can draw as underlined tabs

An index page MAY declare `quickFilterStyle: "tabs"`. Its quick filters MUST then draw as underlined tabs on a
hairline, the current tab marked by the primary colour and an indicator line, each count in a pill, as a tablist in
every look. Without `quickFilterStyle`, or with `"chips"`, the quick filters MUST draw as before. A saved view MAY
carry its own `quickFilterStyle`. Every colour and size of the tabs MUST be a CSS variable with a theme default.

#### Scenario: Inês sees her case list's states as tabs

- GIVEN the My cases view declares `quickFilterStyle: "tabs"` and the quick filters Open, Completed and All with counts
- WHEN Inês opens My cases
- THEN Open, Completed and All draw as tabs with their counts in pills, Open marked as the current tab
- AND a screen reader announces a tab list with Open selected

#### Scenario: Another app's chips are unchanged

- GIVEN a case list that declares quick filters and no `quickFilterStyle`
- WHEN a user opens it in the board look
- THEN the quick filters draw as pressed chips, as before

### Requirement: The selected row's rail can be restyled

The selected table row's rail MUST read its width from `--cn-table-row-selected-rail-width` (default 3px) and its
colour from `--cn-table-row-selected-rail-color` (default the primary colour).

#### Scenario: A token set draws a 2px rail

- GIVEN a token set sets `--cn-table-row-selected-rail-width: 2px`
- WHEN a row is selected
- THEN its rail is 2px wide; without the variable it stays 3px

### Requirement: Quick filter tabs can name a record matched on another field

With `quickFiltersFrom.register`, `schema` and `valueField`, CnIndexPage SHALL label each generated tab with the `labelField` (else title, else name) of the record whose `valueField` equals the tab's value, found in one list request. A value no record carries SHALL keep its raw text, and a failed request SHALL leave every tab with its raw text. The tab SHALL still filter the list on the raw value.

#### Scenario: Glossary terms per portal

- **GIVEN** 24 terms of portal `zuiddrecht` and 7 of `mijn-zuiddrecht`, and `quickFiltersFrom: { field: "portal", register: "portaliq", schema: "portal", valueField: "slug", labelField: "title", allLabel: "Alles" }`
- **THEN** the tabs read "Alles 31", "Gemeente Zuiddrecht 24", "Mijn Zuiddrecht 7"
- **AND** "Gemeente Zuiddrecht" filters the list on `portal: zuiddrecht`

### Requirement: A reference look-up builds only the fields it reads

An index page that looks up the referenced register and schema of its reference columns, its looked-up pills or its
Active-line filters SHALL build the schema fields of those keys only, not of every property of the schema. The specs it
derives SHALL be the same as when every field is built.

#### Scenario: dossiq Cases with two reference columns

- GIVEN the dossiq case schema with 236 properties
- AND a Cases list whose Case type and Status columns name a `labelField`
- WHEN the page renders
- THEN the reference look-up builds the fields of those two keys only
- AND the columns read their labels from the same referenced schemas as before

### Requirement: An address carrying @myTeam opens on the reader's team

When an index page's address carries `@myTeam` in a filter, the list SHALL wait for the reader's team and then filter on
it (or on several teams, or on none for a reader in no team), as a saved view on `@myTeam` does. The token SHALL not be
sent or shown literally once the team is read.

#### Scenario: DqWerkbord

- GIVEN /apps/dossiq/cases?_view=board&assignedGroup=@myTeam for a reader in Woo en informatie
- THEN the board shows that team's cases and the Active line reads "Team: Woo en informatie"

### Requirement: Built-in row actions can be placed among app actions

On a `type: "index"` page, `config.actions` (and a named source's `rowActions`) SHALL accept the placeholder strings `builtin:view`, `builtin:edit`, `builtin:copy` and `builtin:delete`. Each placeholder MUST put that built-in at its array position. An object entry MUST always be treated as an app action, whatever its `id`, and MUST NOT replace or suppress a built-in. Enabled built-ins that are not placed MUST be appended after all other entries in the order View, Edit, Copy, Delete. The table, list view, card grid, right-click context menu and keyboard primary action MUST all use this one resolved order. The keyboard primary action MUST run the first entry the row's menu shows and enables, skipping entries hidden by `visible` / `visibleWhen` and entries that are `disabled` for the row.

#### Scenario: Built-ins placed around an app action

- **GIVEN** an index page with all built-in toggles on except `showViewAction: false`
- **AND** `config.actions` is `["builtin:edit", "builtin:copy", { "id": "file-list", "label": "File list", "handler": "openPublicationFiles" }, "builtin:delete"]`
- **WHEN** a row's action menu renders
- **THEN** the entries MUST be, in order: Edit, Copy, File list, Delete

#### Scenario: Unplaced built-ins are appended

- **GIVEN** all built-in toggles on
- **AND** `config.actions` is `["builtin:edit", { "id": "archive", "label": "Archive" }]`
- **WHEN** a row's action menu renders
- **THEN** the entries MUST be, in order: Edit, Archive, View, Copy, Delete

#### Scenario: An object with a reserved id stays an app action

- **GIVEN** `showEditAction` is on
- **AND** `config.actions` is `[{ "id": "edit", "label": "Open editor", "handler": "openEditor" }]`
- **WHEN** a row's action menu renders
- **THEN** "Open editor" and the built-in Edit MUST both render, "Open editor" first
- **AND** choosing either MUST run only its own handler

#### Scenario: Every surface shows the same order

- **GIVEN** `config.actions` is `["builtin:edit", { "id": "file-list", "label": "File list" }]`
- **WHEN** the row menu in table, list and card view, and the right-click menu, render for the same row
- **THEN** each MUST list Edit before File list
- **AND** the keyboard primary action on that row MUST run Edit

#### Scenario: The keyboard primary action skips hidden and disabled entries

- **GIVEN** a row whose first resolved action is hidden for it by `visibleWhen`, and whose second is `disabled` for it
- **WHEN** the user runs the keyboard primary action on that row
- **THEN** the third entry MUST run
- **AND** neither the hidden nor the disabled action MUST run

#### Scenario: A named source places built-ins in its own row actions

- **GIVEN** an index page backed by a named source that implements `deleteRow` and declares `rowActions: ["builtin:delete", { "id": "open", "label": "Open", "action": "open" }]`
- **AND** the manifest declares no `config.actions`
- **WHEN** a row's action menu renders
- **THEN** the entries MUST be, in order: Delete, Open

#### Scenario: Existing fleet patterns render unchanged

- **GIVEN** a page with `showViewAction: false` and `config.actions: [{ "id": "view", "label": "View", "handler": "navigate", "route": "item-detail" }]`
- **AND** a page with `config.actions: [{ "id": "edit", "label": "Open editor", "handler": "openEditor" }]` and the built-in Edit on
- **AND** a page with `showEditAction: false`, `showCopyAction: false` and `config.actions: [{ "id": "change", "label": "Change", "handler": "openChange" }]`
- **WHEN** each page's row menu renders in English
- **THEN** each page MUST render its app actions first, then its enabled built-ins in default order, as before this change
- **AND** the built-ins' testids MUST be `cn-action-item-view`, `cn-action-item-edit`, `cn-action-item-copy` and `cn-action-item-delete`, and the app actions' testids MUST be unchanged
- **AND** entries MUST NOT share a render key

### Requirement: The toggle decides whether a placed built-in renders

A placeholder for a built-in whose toggle (`actionToggles`, `show*Action`, or a named source's default) is off SHALL render nothing. When the manifest itself turns that built-in off, `validateManifest()` MUST return a warning naming the placeholder. The page MUST NOT warn about it at runtime, because a toggle turned off at runtime (a permission check, `readOnly`) is legitimate.

#### Scenario: Placeholder for a disabled built-in

- **GIVEN** `actionToggles.showCopyAction` is `false`
- **AND** `config.actions` is `["builtin:edit", "builtin:copy"]`
- **WHEN** a row's action menu renders
- **THEN** Copy MUST NOT render
- **AND** `validateManifest()` MUST return a warning naming `builtin:copy`

#### Scenario: Placeholder for a built-in turned off at runtime

- **GIVEN** `config.actions` is `["builtin:edit", "builtin:delete"]` and the manifest leaves Delete on
- **AND** the page turns `showDeleteAction` off at runtime for a user without the permission
- **WHEN** a row's action menu renders
- **THEN** Delete MUST NOT render
- **AND** no warning about `builtin:delete` MUST be logged

### Requirement: Invalid placement strings are manifest errors

The v2 manifest schema SHALL reject any string in `config.actions` other than the four placeholders, a placeholder repeated within one array, an object whose `id` starts with `builtin:`, and an object that sets a `builtin` key. On any page type other than `index`, the schema MUST reject strings in `config.actions`. Because both apps' `check:manifest` and the library's `validateManifestV2()` validate against this schema, both MUST report these errors.

#### Scenario: Unknown placeholder

- **WHEN** an index page declares `config.actions: ["builtin:archive"]`
- **THEN** schema validation MUST fail on that entry

#### Scenario: Bare reserved string

- **WHEN** an index page declares `config.actions: ["edit"]`
- **THEN** schema validation MUST fail on that entry

#### Scenario: Repeated placeholder

- **WHEN** an index page declares `config.actions: ["builtin:edit", "builtin:edit"]`
- **THEN** schema validation MUST fail on `config.actions`

#### Scenario: Repeated placeholder from a named source

- **GIVEN** a named source whose `rowActions` are `["builtin:delete", "builtin:delete"]`
- **WHEN** a row's action menu renders
- **THEN** Delete MUST render once
- **AND** a warning about the repeated placeholder MUST be logged in development

#### Scenario: App action claims the built-in namespace by id

- **WHEN** an index page declares `config.actions: [{ "id": "builtin:edit", "label": "Edit" }]`
- **THEN** schema validation MUST fail on that entry's `id`

#### Scenario: App action claims the built-in marker

- **WHEN** an index page declares `config.actions: [{ "id": "edit", "label": "Edit", "builtin": true }]`
- **THEN** schema validation MUST fail on that entry

#### Scenario: Placeholder on a detail page

- **WHEN** a `type: "detail"` page declares `config.actions: ["builtin:edit"]`
- **THEN** schema validation MUST fail on that entry

### Requirement: Delete placed before other actions produces a warning

`validateManifest()` SHALL return a `warnings` array beside `errors` for v2 manifests, filled by `validateManifestV2()`'s post-schema checks, so an app's `check:manifest` can print them in CI without failing on them. When the built-in Delete is enabled and is not the last entry of an index page's effective row action order (the declared entries followed by the enabled built-ins that are not placed), it MUST add a warning and MUST NOT add an error, and the placement MUST be honoured at runtime. On a page with `config.entitySource`, whose built-in defaults depend on the source at runtime, the validator MUST NOT add this warning; the runtime development warning still applies.

#### Scenario: Delete placed first

- **GIVEN** a v2 manifest
- **WHEN** an index page declares `config.actions: ["builtin:delete", "builtin:edit"]`
- **THEN** `validateManifest()` MUST return `valid: true` with one warning about `builtin:delete`
- **AND** the row menu MUST list Delete before Edit

#### Scenario: Delete last in the array but followed by appended built-ins

- **GIVEN** a v2 manifest with the built-in Edit enabled
- **WHEN** an index page declares `config.actions: [{ "id": "archive", "label": "Archive" }, "builtin:delete"]`
- **THEN** the row menu MUST list Archive, Delete, then the appended built-ins including Edit
- **AND** `validateManifest()` MUST return one warning about `builtin:delete`

#### Scenario: Delete appended by default

- **GIVEN** a v2 manifest
- **WHEN** an index page declares `config.actions: ["builtin:edit", { "id": "archive", "label": "Archive" }]`
- **THEN** `validateManifest()` MUST return no warning about Delete

#### Scenario: Entity-source page is not checked by the validator

- **GIVEN** a v2 manifest
- **WHEN** an index page with `config.entitySource` declares `config.actions: ["builtin:delete", { "id": "open", "label": "Open" }]`
- **THEN** `validateManifest()` MUST return no warning about Delete
- **AND** if the source implements `deleteRow`, a development warning about `builtin:delete` MUST be logged when the page renders

### Requirement: Built-in row actions carry stable ids

Built-in row actions SHALL carry the ids `view`, `edit`, `copy` and `delete`. Their `data-testid` MUST be `cn-action-item-<id>` in every locale, and their render key and click matching MUST use the id rather than the label. The `action` event payload MUST keep `action` as the label, MUST add the action's `id`, and MUST add `builtin: true` for a built-in only, so a built-in and an app action sharing an id stay distinguishable. When matching built-ins against the row availability block (`rowActionField`, default `@self.actions`), the id MUST be used, never the label; a block entry that equals a built-in's translated label MUST NOT match it.

#### Scenario: Testid in a non-English locale

- **GIVEN** the user's language is Dutch, so the built-in Edit is labelled "Bewerken"
- **WHEN** a row's action menu renders
- **THEN** the Edit entry MUST have `data-testid="cn-action-item-edit"`

#### Scenario: Event payload keeps the label

- **WHEN** the user chooses the built-in Edit
- **THEN** the `action` event payload MUST contain `action: "Edit"` (the label), `id: "edit"` and `builtin: true`

#### Scenario: Built-in and app action with the same id

- **GIVEN** `showEditAction` is on
- **AND** `config.actions` is `[{ "id": "edit", "label": "Open editor", "handler": "openEditor" }]`
- **WHEN** the user chooses "Open editor"
- **THEN** the payload MUST contain `id: "edit"` and MUST NOT contain `builtin: true`
- **AND** only the `openEditor` handler MUST run
- **WHEN** the user then chooses the built-in Edit
- **THEN** the payload MUST contain `id: "edit"` and `builtin: true`
- **AND** only the built-in edit dialog MUST open

#### Scenario: Availability block names built-ins by id

- **GIVEN** a row whose `@self.actions` is `["edit", "delete"]`
- **AND** all built-in toggles on
- **WHEN** a row's action menu renders
- **THEN** only Edit and Delete MUST render among the built-ins

#### Scenario: Availability block names a built-in by label

- **GIVEN** a row whose `@self.actions` is `["Edit"]`
- **AND** all built-in toggles on
- **WHEN** a row's action menu renders
- **THEN** no built-in MUST render

### Requirement: The right-click menu and the row menu stay in sync

The right-click context menu on a CnIndexPage row SHALL be the same menu as that row's actions menu. It MUST be built from the same per-row list (`rowActionsFor(row)`), so it MUST contain the same entries, in the same order, after the same `@self.actions` narrowing and the same visibility rules (`visible`, and a locally decidable `visibleWhen`). Each entry MUST carry the same render key, `data-testid` and `action` event payload in both menus.

#### Scenario: Context menu narrowed like the row menu

- **GIVEN** `config.actions` is `["builtin:edit", { "id": "file-list", "label": "File list" }, "builtin:delete"]`
- **AND** a row whose `@self.actions` is `["edit", "delete"]`
- **WHEN** the user right-clicks that row
- **THEN** the context menu MUST list Edit, Delete, exactly as that row's actions menu does
- **AND** "File list" MUST NOT appear in either menu

#### Scenario: The closing context menu keeps its entries

- **GIVEN** the user right-clicked a row whose `@self.actions` is `["edit", "delete"]`
- **WHEN** the context menu closes and its hide animation runs
- **THEN** the menu MUST keep that row as its target and keep listing Edit, Delete
- **AND** a close that lands after the user right-clicks another row MUST NOT clear the new menu's row

#### Scenario: Context menu hides what the row menu hides

- **GIVEN** an app action with `visibleWhen` that is false for a row
- **WHEN** that row's actions menu and its context menu render
- **THEN** the action MUST NOT appear in either menu

### Requirement: Built-in row actions match OpenRegister permission verbs

When CnIndexPage narrows a row's actions by its availability block (`rowActionField`, default `@self.actions`), a built-in row action MUST be allowed when the block allows its id OR the permission verb that governs it: `read` for View, `update` for Edit, `read` for Copy, `delete` for Delete. A built-in whose id and verb the block both leave out MUST NOT render. The three block shapes (a list of ids, a map of id to boolean, a map or list of `{ allowed, reason }`) MUST all be read this way. An app action MUST match by its own id only, even when that id is `view`, `edit`, `copy` or `delete`. `rowActionsNotDeclared(row)` MUST NOT list a verb that governs a declared built-in.

#### Scenario: OpenRegister's block keeps all four built-ins

- **GIVEN** all built-in toggles on
- **AND** a row whose `@self.actions` is `["read", "update", "delete", "destroy", "export", "assign"]`
- **WHEN** the row's action menu renders
- **THEN** View, Edit, Copy and Delete MUST render
- **AND** `rowActionsNotDeclared(row)` MUST return `["assign", "destroy", "export"]`

#### Scenario: A refused verb hides its built-in

- **GIVEN** a row whose `@self.actions` is `{ "read": true, "update": false, "delete": true }`
- **WHEN** the row's action menu renders
- **THEN** View, Copy and Delete MUST render and Edit MUST NOT

#### Scenario: Ids still match

- **GIVEN** a row whose `@self.actions` is `["edit", "delete"]`
- **WHEN** the row's action menu renders
- **THEN** only Edit and Delete MUST render among the built-ins

#### Scenario: An app action sharing a built-in id is not mapped

- **GIVEN** `config.actions` is `[{ "id": "edit", "label": "Open editor" }]`
- **AND** a row whose `@self.actions` is `["update"]`
- **WHEN** the row's action menu renders
- **THEN** "Open editor" MUST NOT render

### Requirement: A built-in carries the refusal reason of its verb

`rowActionRefusal(row, action)` for a built-in MUST return `''` when the block allows the built-in by its id or its verb. When neither is allowed, it MUST return the reason given for the built-in's own id when there is one, else the reason given for its verb, else `''`.

#### Scenario: Verb refused with a reason

- **GIVEN** a row whose `@self.actions` is `{ "read": true, "update": { "allowed": false, "reason": "The case is closed" } }`
- **WHEN** a caller asks `rowActionRefusal(row, <built-in Edit>)`
- **THEN** it MUST return "The case is closed"

#### Scenario: Allowed by its id despite a refused verb

- **GIVEN** a row whose `@self.actions` is `{ "edit": true, "update": { "allowed": false, "reason": "The case is closed" } }`
- **WHEN** the row's action menu renders
- **THEN** Edit MUST render
- **AND** `rowActionRefusal(row, <built-in Edit>)` MUST return `''`

### Requirement: The row menu offers Edit, not View, when the row opens the detail page

When a click on a row of `CnIndexPage` navigates to that record's detail page
(`rowClickOpens` is true and `viewTo`, when set, returns a location for the
row), the row's action menu MUST NOT contain the built-in View action. The
built-in Edit action, labelled "Edit" (Dutch "Bewerken") with the pencil icon,
MUST remain when its toggle is on and the row's availability allows it. The
same list MUST apply to the right-click context menu. A row that has no detail
page (`rowClickOpens` false, or `viewTo` returns null for it) MUST keep View.
An action the page declares itself MUST NOT be removed by this rule. The rule
MUST apply in every look.

#### Scenario: A row that opens the detail page

- **GIVEN** a page with `rowClickToView` on and a `row-click` listener, and the default built-in actions
- **WHEN** the row menu renders
- **THEN** it MUST contain Edit with the pencil icon and MUST NOT contain View

#### Scenario: A row without a detail page

- **GIVEN** a page with no row-click listener, or a `viewTo` that returns null for the row
- **WHEN** the row menu renders
- **THEN** it MUST contain View

#### Scenario: An action the page declared

- **GIVEN** a page that declares its own action "Open case" and whose rows open the detail page
- **WHEN** the row menu renders
- **THEN** "Open case" MUST still render and the built-in View MUST NOT

#### Scenario: The board look

- **GIVEN** the same page under `look: "board"`
- **WHEN** the row menu renders
- **THEN** it MUST offer the same actions as without the look

@e2e exclude Covered by unit tests over the real CnIndexPage; the rule has no layout.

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

### Requirement: An index page can draw a stat row above the list

CnIndexPage SHALL read `statRow`, a list of widget definitions `{ id, type,
title?, content }` (default empty), and SHALL draw them between the header
and the toolbar in a CnKpiGrid with `columns: "auto"`, in the listed order,
each in a widget card without a title and without an Actions menu. A type
SHALL resolve through the app's widget registry, then the dashboard catalog,
then the built-in widgets; an entry without an id or with a type nothing
resolves SHALL be skipped with a development warning. Without `statRow` the
page SHALL render as before.

#### Scenario: Three tiles above the queue

- **GIVEN** `statRow` with three `stat` widgets
- **WHEN** the page renders
- **THEN** the three tiles sit in an auto-fit row above the toolbar, in the listed order

### Requirement: An index page can draw a side panel beside the list

CnIndexPage SHALL read `sidePanel`, a list of widget definitions `{ id, type,
title?, content, headerLink? }` (default empty), and SHALL draw them as an
`aside` of titled cards (title through the host translate function, the
`headerLink` in the card header, no Actions menu) in a 300px column right of
the toolbar and the list, 20px from them, 16px between cards (20px under the board look, as boards PqQueue and DqTeamQueue draw it; see board-index-side-panel-cards). Below 1024px
the column SHALL sit above the toolbar. Types SHALL resolve as for the stat
row. Without `sidePanel` the page SHALL render as before.

#### Scenario: Team today beside the queue

- **GIVEN** `sidePanel` with an app widget titled "Team today" and a table widget
- **WHEN** the page renders
- **THEN** an aside right of the list holds both cards, the first titled with the translated "Team today"

### Requirement: A named source can filter from its column headers through its search fields

A named source that declares `headerFilters: "searchFields"` SHALL give a column a header filter exactly when the field
the column filters on (`filterField`, else its key) is a search field the page declares in `sidebar.fields`. The
filter's control SHALL follow that field: a choice list for an enum (with its labels), a from-to date for a date, a
search over the `optionsSource` objects for a reference. A header choice SHALL set the same active filter the sidebar
sets for that field, a date range as one `{ from, to }` value. A header filter SHALL show as active while that filter
is set, including a default filter. A column without a declared search field SHALL draw no header filter.

#### Scenario: DqTaken

- **GIVEN** the Tasks list with the sidebar fields `objectUuid`, `state`, `priority`, `kind`, `dueAt` and the default
  filter `dueAt: { from: @monthStart, to: @monthEnd }`
- **THEN** the Onderwerp, Status, Prioriteit and Deadline headers carry a funnel, the Deadline one active, and Taak and
  Behandelaar carry none
- **WHEN** the reader picks "In uitvoering" in the Status funnel
- **THEN** the inbox is asked again with `state=active`, and the chip "Status: In uitvoering" appears

#### Scenario: Handler

- **GIVEN** that the inbox has no assignee predicate
- **THEN** the Behandelaar header carries no funnel (it lands when OpenRegister grows the parameter)

### Requirement: A filter held as one value narrows the list

An active filter held as a single string, number or boolean, from `defaultFilters` or from the address, SHALL be sent
with the list request as that property's value, exactly as a selection of one value is. An empty value SHALL send
nothing.

#### Scenario: DqOrganisaties

- **GIVEN** the organisations list with `defaultFilters: { "address.place": "Zuiddrecht" }`
- **WHEN** the list loads
- **THEN** the request carries `address.place=Zuiddrecht` and the list shows only organisations in Zuiddrecht

### Requirement: Nextcloud presence survives limited user enumeration

Every reader of Nextcloud user statuses in the library (the `team-workload` widget and the `users` index source, besides the people widget) MUST, when the user_status list answers nothing, read the status of each listed person one by one, at most 100 people. When the list answers anything, it MUST NOT read any status one by one. When the list read itself fails, it MUST NOT read any status one by one. A person without a status reads as before (absent / no line).

#### Scenario: team workload with enumeration limited to groups
- GIVEN user enumeration is limited to groups, so the status list answers nothing
- AND Pieter is online, Fatma away, Lars in a meeting and Tim has no status
- THEN the team workload widget reads "Available", "Away" and "Absent today" for Pieter, Fatma and Tim
- AND its header note reads "3 of 4 present"

#### Scenario: a group's members with enumeration limited
- GIVEN the status list answers nothing
- AND Jamal has the message "Buiten" and Lars is online
- THEN the members' "today" column reads "Buiten" and "Present"

### Requirement: An index page reads the app config the server provisions

CnAppRoot SHALL provide `cnAppConfig` from the object its app provisions as `config` initial state, so an index page
declared in the manifest resolves `@config.<key>` tokens in its quick filters, footer note and default filters without a
host component. A value that is not a plain object SHALL read as an empty config. A page's own `appConfig` SHALL still
win key by key.

#### Scenario: A provisioned default pipeline

- **GIVEN** pipelinq provisions `config` as `{ "defaultPipeline": "12" }`
- **AND** its Leads index page declares `defaultFilters: { "pipeline": "@config.defaultPipeline?" }`
- **WHEN** the page opens
- **THEN** the list is filtered on pipeline `12`

### Requirement: A row-count column is read beside the list

When a table column's `aggregate` has `op: "count"` and its `where` holds
exactly one `"@self.<path>"` value and no token elsewhere, `CnIndexPage` SHALL,
when created in table view, send one list request for the aggregate's schema
with `_limit=0`, the other `where` filters, and a terms facet on the linked
key. `CnDataTable` SHALL take that answer once, within 30 seconds, and SHALL
give each row the count of the bucket whose value equals the row's value, or 0
when no bucket has it. It SHALL use the answer only when `total_count` equals
the number of buckets and the bucket counts plus `missing` equal the total;
otherwise, when the request failed, or when no answer was prefetched, it SHALL
count as before.

#### Scenario: Pages per portal in one request beside the list

- **GIVEN** a column with `aggregate: { register: "portaliq", schema: "page", op: "count", where: { portal: "@self.slug" } }`
- **WHEN** the index page is created in table view
- **THEN** it sends one list request for `page` with `_limit` 0 and `_facets[portal][type]` = `terms`, before the list has answered
- **AND** when the rows arrive, each row reads the count of its slug's bucket without another request
- **AND** a portal without pages reads 0
- @e2e exclude request shaping and bucket mapping, covered by `tests/utils/rowCountBesideTheList.spec.js` (jest)

#### Scenario: An incomplete answer is not trusted

- **GIVEN** the facet answer leaves buckets out, or its buckets do not add up to the total
- **WHEN** the table loads its aggregates
- **THEN** it counts through the batch count endpoint as before
- @e2e exclude fallback, covered by `tests/utils/rowCountBesideTheList.spec.js` (jest)

### Requirement: An endpoint source may fill its url from the page address

The `endpoint` index source MAY take `queryParams`, a list of keys of the page's
address it reads. Each such key SHALL be sent with the request. A `{key}` in the
source's `url` SHALL be filled with that key's value, URL-encoded, and the key
SHALL then not also be sent as a query parameter. While the url names a key the
request does not hold, the source SHALL NOT send a request and SHALL show no
rows, and its count SHALL be unknown. A key that is one of the source's own
settings (`url`, the paths, the texts, `queryParams` itself) SHALL NOT be read
from the address, even when `queryParams` names it.

#### Scenario: A versions list read by file id
@e2e exclude covered by tests/components/endpointSourceUrlFromRoute.spec.js
- GIVEN an endpoint source with url `/apps/filinq/api/documents/{fileId}/versions` and `queryParams: ["fileId"]`
- WHEN the page is opened with `?fileId=42`
- THEN the source reads `/apps/filinq/api/documents/42/versions` without a `fileId` query parameter

#### Scenario: No file id, no request
@e2e exclude covered by tests/components/endpointSourceUrlFromRoute.spec.js
- GIVEN the same source
- WHEN the page is opened without `fileId`
- THEN no request is sent and the list is empty

#### Scenario: The address cannot replace the source's url
@e2e exclude covered by tests/components/endpointSourceUrlFromRoute.spec.js
- GIVEN an endpoint source whose `queryParams` names `url` and `fileId`
- WHEN the page is opened with `?url=/apps/other/api/x&fileId=42`
- THEN the source reads only `fileId` from the address and keeps its own url

### Requirement: An endpoint index shows a summary of its answer

An index page with `entitySource: "endpoint"` MAY declare `sourceConfig.summary`, a list of `{ label, path }`. The page SHALL read each entry's value at its dot-path in the same answer the rows came from, without a second request, and SHALL show the entries above the list in declared order: the label through the app's translate, a boolean as Yes or No. An entry whose path holds nothing, an object or a list SHALL be left out. A refused load SHALL show no summary. The declaration SHALL NOT be sent as a query parameter.

#### Scenario: The verdict and counts show above the list

- **GIVEN** an index page with `entitySource: "endpoint"` whose answer carries fields next to the rows (a verdict, counts per zone, a boolean flag), and a `summary` naming them
- **WHEN** the page loads
- **THEN** a summary block above the list shows those fields from the same answer, and only one request was made
- @e2e exclude library component without an app page of its own; covered by Jest (CnIndexPageEndpointStates.spec.js, indexSourcesEndpointSummary.spec.js)

### Requirement: An endpoint index saves a flag with a switch

An endpoint index page MAY declare a switch bound to a boolean field of its answer, with a PUT url and an `{ enabled }` body. When the endpoint refuses the change with 409 and a `blocking` list, the switch SHALL stay in its old state and the page SHALL show the refusal text with the blocking entries named.

#### Scenario: A refused flag stays and names what blocks it

- **GIVEN** a declared switch bound to a boolean field of that answer with a PUT url and a `{ enabled }` body
- **WHEN** the reader flips it and the endpoint answers 409 with a `blocking` list
- **THEN** the switch stays in its old state and the refusal text, with the blocking entries named, is shown on the page
- @e2e exclude library component without an app page of its own; covered by Jest (CnIndexPageEndpointStates.spec.js, indexSourcesEndpointFlagSwitch.spec.js)

### Requirement: A row modal that saved reloads the list

A row action that opens a registered modal with the row as props SHALL reload the list when the modal reports it saved. The modal's registry entry names the event that reports it with `refreshOn`; on that event the app root SHALL fire `cn:page:refresh` and close the modal. An entry without `refreshOn` SHALL behave as before.

#### Scenario: The list reloads after the modal saved

- **GIVEN** a row action that opens a registered modal with the row as props
- **WHEN** the modal reports it saved
- **THEN** the list reloads
- @e2e exclude library component without an app page of its own; covered by Jest (CnAppRoot.registry.spec.js; the index page reloads on cn:page:refresh as before)
