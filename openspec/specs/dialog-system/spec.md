---
status: in-progress
---

# Dialog System — Components Spec

**OpenSpec changes**: enrich-icon-picker-and-markdown-wysiwyg (in-progress — adds a schema-driven `widget: 'icon'` field renderer to CnFormDialog)

## Purpose
Specifies the two-phase dialog pattern used by all 8 dialog components: CnDeleteDialog, CnCopyDialog, CnFormDialog, CnAdvancedFormDialog, CnMassDeleteDialog, CnMassCopyDialog, CnMassExportDialog, CnMassImportDialog.

---

## Requirements

### Requirement: REQ-DG-001 — Two-Phase Confirm-Then-Result Pattern

All dialog components MUST follow the two-phase confirm-then-result lifecycle. Phase 1 (confirm) shows a form or confirmation prompt. Phase 2 (result) shows success or error feedback. The dialog never performs the action itself — it emits an event and waits for the parent to call `setResult()` via a template ref.

#### Scenario: Confirm phase renders action prompt with confirm and cancel buttons

- GIVEN any dialog component is rendered (CnDeleteDialog, CnCopyDialog, CnFormDialog, CnAdvancedFormDialog, CnMassDeleteDialog, CnMassCopyDialog, CnMassExportDialog, or CnMassImportDialog)
- AND the internal `result` data property is `null`
- THEN the dialog MUST render its confirm-phase content (form, warning, or review list)
- AND a cancel button MUST be visible with the label from the `cancelLabel` prop (default: `"Cancel"`)
- AND a confirm button MUST be visible with the label from `confirmLabel` prop (or computed `resolvedConfirmLabel`)
- AND cancel MUST emit `@close` via `$emit('close')`
- AND the dialog MUST NOT close itself on confirm

#### Scenario: Confirm triggers loading state and emits confirm event

- GIVEN the dialog is in confirm phase (`result === null`)
- WHEN the user clicks the confirm button
- THEN the dialog MUST set `this.loading = true`
- AND the confirm button icon MUST switch to `NcLoadingIcon` (size 20)
- AND the dialog MUST emit `@confirm` with the dialog-specific payload
- AND `NcDialog` MUST receive `:can-close="!loading"` to prevent dismissal during the operation
- AND the dialog MUST NOT close itself — the parent controls the lifecycle via `setResult()`

#### Scenario: Result phase shows success and auto-closes after 2000ms

- GIVEN the parent calls `dialogRef.setResult({ success: true })` on the dialog ref
- THEN the dialog MUST set `this.loading = false` and `this.result = resultData`
- AND an `NcNoteCard` with `type="success"` MUST render showing the `successText` prop value
- AND the confirm button MUST be hidden (`v-if="result === null"`)
- AND the cancel button label MUST switch to `closeLabel` (default: `"Close"`)
- AND the dialog MUST call `setTimeout(() => this.$emit('close'), 2000)` to auto-close
- AND the timeout handle MUST be stored in `this.closeTimeout` for cleanup in `beforeDestroy`

#### Scenario: Result phase shows error without auto-closing

- GIVEN the parent calls `dialogRef.setResult({ error: 'Network timeout' })`
- THEN the dialog MUST set `this.loading = false` and `this.result = resultData`
- AND an `NcNoteCard` with `type="error"` MUST render showing the error message string
- AND the dialog MUST NOT auto-close — the user MUST dismiss it manually via the close button
- AND the close button label MUST show `closeLabel` (default: `"Close"`)

#### Scenario: Timeout is cleaned up on destroy to prevent memory leaks

- GIVEN a dialog has triggered a success auto-close timeout
- WHEN the dialog is destroyed before the timeout fires (e.g., parent removes it from DOM)
- THEN the `beforeDestroy` hook MUST call `clearTimeout(this.closeTimeout)` to prevent stale emissions

---

### Requirement: REQ-DG-002 — setResult Ref Pattern

All dialogs MUST expose a public `setResult(resultData)` method that the parent calls via a template ref. This is the sole mechanism for transitioning from confirm phase to result phase. CnFormDialog additionally MUST expose `setValidationErrors(fieldErrors)`.

#### Scenario: Parent calls setResult via template ref after API success

- GIVEN a CnDeleteDialog is rendered with `ref="deleteDialog"`
- AND the parent receives `@confirm` with item ID and performs a successful API call
- WHEN the parent calls `this.$refs.deleteDialog.setResult({ success: true })`
- THEN the dialog MUST transition to result phase showing success NcNoteCard
- AND the dialog MUST auto-close after 2000ms

#### Scenario: Parent calls setResult via template ref after API error

- GIVEN a CnCopyDialog is rendered with `ref="copyDialog"`
- AND the parent receives `@confirm` and the API call fails
- WHEN the parent calls `this.$refs.copyDialog.setResult({ error: 'Item not found' })`
- THEN the dialog MUST transition to result phase showing the error message
- AND the dialog MUST NOT auto-close

#### Scenario: CnFormDialog setValidationErrors sets per-field errors without transitioning to result phase

- GIVEN a CnFormDialog is rendered with `ref="formDialog"`
- AND the parent receives `@confirm` and the API returns validation errors
- WHEN the parent calls `this.$refs.formDialog.setValidationErrors({ title: 'Already exists', slug: 'Must be unique' })`
- THEN the dialog MUST set `this.loading = false`
- AND the dialog MUST merge the errors into `this.errors` (using `{ ...this.errors, ...fieldErrors }`)
- AND the dialog MUST remain in confirm phase (NOT transition to result phase)
- AND the `title` field MUST show `"Already exists"` as helper text with error styling
- AND the `slug` field MUST show `"Must be unique"` as helper text with error styling

#### Scenario: CnIndexPage exposes named forwarding methods for all dialog refs

- GIVEN a CnIndexPage is rendered with `ref="indexPage"`
- THEN the following public methods MUST be available on the CnIndexPage ref:
  - `setFormResult(resultData)` — forwards to `this.$refs.formDialog.setResult(resultData)`
  - `setSingleDeleteResult(resultData)` — forwards to `this.$refs.singleDeleteDialog.setResult(resultData)`
  - `setSingleCopyResult(resultData)` — forwards to `this.$refs.singleCopyDialog.setResult(resultData)`
  - `setMassDeleteResult(resultData)` — forwards to `this.$refs.massDeleteDialog.setResult(resultData)`
  - `setMassCopyResult(resultData)` — forwards to `this.$refs.massCopyDialog.setResult(resultData)`
  - `setExportResult(resultData)` — forwards to `this.$refs.exportDialog.setResult(resultData)`
  - `setImportResult(resultData)` — forwards to `this.$refs.importDialog.setResult(resultData)`
  - `openFormDialog(item)` — programmatically opens the form dialog (null = create, object = edit)

---

### Requirement: REQ-DG-003 — CnDeleteDialog — Single-Item Delete Confirmation

CnDeleteDialog MUST render a warning message with `{name}` placeholder substitution and a destructive confirm button. It MUST emit `@confirm` with the item's `id`.

#### Scenario: Delete warning text resolves the {name} placeholder from the item

- GIVEN `item = { id: '123', title: 'Report Q1' }` and `nameField = "title"`
- WHEN CnDeleteDialog renders
- THEN the `resolvedWarningText` computed MUST replace `{name}` in `warningText` with `"Report Q1"`
- AND the default warning MUST read: `Are you sure you want to permanently delete "Report Q1"? This action cannot be undone.`
- AND the warning MUST render inside an `NcNoteCard` with `type="warning"`

#### Scenario: Name resolution falls back through a defined chain

- GIVEN `nameField = "label"` and `item = { id: 'abc', title: 'Foo' }` (no `label` property)
- THEN `itemName` MUST be resolved by the chain: `item[nameField]` -> `item.name` -> `item.title` -> `item.id`
- AND in this case, `itemName` MUST be `"Foo"` (from `item.title`)

#### Scenario: Confirm button uses destructive error styling with trash icon

- GIVEN the dialog is in confirm phase
- THEN the confirm button MUST have `type="error"` (red destructive styling)
- AND the confirm button icon MUST be `TrashCanOutline` (from `vue-material-design-icons`)
- AND the confirm button label MUST use `confirmLabel` prop (default: `"Delete"`)

#### Scenario: Confirm emits item ID as payload

- GIVEN `item = { id: '456', title: 'Draft' }`
- WHEN the user clicks the confirm button
- THEN `@confirm` MUST emit `'456'` (the item's `id` property)
- AND `this.loading` MUST be set to `true`

#### Scenario: Dialog size is small

- GIVEN a CnDeleteDialog is rendered
- THEN `NcDialog` MUST receive `size="small"`

---

### Requirement: REQ-DG-004 — CnCopyDialog — Single-Item Copy with Naming Pattern

CnCopyDialog MUST offer three naming patterns and show a real-time preview of the new name. It MUST emit `@confirm` with `{ id, newName }`.

#### Scenario: Naming pattern selector offers three options with default

- GIVEN an item with name `"Report Q1"`
- WHEN CnCopyDialog renders
- THEN an `NcSelect` MUST render with `patternOptions` containing:
  - `{ id: 'copy-of', label: 'Copy of {name}' }` (default selected)
  - `{ id: 'name-copy', label: '{name} - Copy' }`
  - `{ id: 'name-parens', label: '{name} (Copy)' }`
- AND the NcSelect MUST have `:clearable="false"` (a pattern must always be selected)

#### Scenario: Real-time preview shows original and new name

- GIVEN `item = { title: 'Budget 2025' }` and selected pattern is `"copy-of"`
- THEN the preview row MUST show: `"Budget 2025"` -> `"Copy of Budget 2025"`
- AND the original name MUST have class `cn-copy__preview-original` (muted text)
- AND the new name MUST have class `cn-copy__preview-new` (bold text)
- AND an arrow separator (`&rarr;`) MUST appear between them

#### Scenario: Pattern change updates the preview immediately

- GIVEN the current pattern is `"copy-of"` and item name is `"Report"`
- WHEN the user selects `"name-parens"` from the NcSelect
- THEN the preview MUST update to show `"Report"` -> `"Report (Copy)"`

#### Scenario: Confirm emits id and newName based on selected pattern

- GIVEN `item = { id: '789', title: 'Invoice' }` and selected pattern is `"name-copy"`
- WHEN the user clicks confirm
- THEN `@confirm` MUST emit `{ id: '789', newName: 'Invoice - Copy' }`

#### Scenario: Confirm button uses primary styling with copy icon

- GIVEN the dialog is in confirm phase
- THEN the confirm button MUST have `type="primary"`
- AND the confirm button icon MUST be `ContentCopy` (from `vue-material-design-icons`)

---

### Requirement: REQ-DG-005 — CnFormDialog — Schema-Driven Create/Edit Form

CnFormDialog MUST auto-generate form fields from a JSON Schema using `fieldsFromSchema()`. It MUST support create mode (item=null) and edit mode (item provided). It MUST validate client-side before emitting `@confirm` with the form data.

#### Scenario: Create mode initializes empty form with field defaults

- GIVEN `item = null` and a `schema` with properties `{ title: { type: 'string' }, active: { type: 'boolean', default: true }, tags: { type: 'array', items: { type: 'string' } } }`
- WHEN CnFormDialog renders
- THEN `isCreateMode` MUST be `true`
- AND `resolvedTitle` MUST be `"Create {schema.title}"` (e.g., `"Create Contact"`)
- AND `resolvedConfirmLabel` MUST be `"Create"`
- AND `formData` MUST be initialized: `{ title: null, active: true, tags: [] }`
- AND the confirm button icon MUST be `Plus`

#### Scenario: Edit mode populates form from existing item

- GIVEN `item = { id: '123', title: 'Foo', status: 'active' }` and a schema
- WHEN CnFormDialog renders
- THEN `isCreateMode` MUST be `false`
- AND `resolvedTitle` MUST be `"Edit {schema.title}"`
- AND `resolvedConfirmLabel` MUST be `"Save"`
- AND `formData` MUST be a deep clone of the item (via `JSON.parse(JSON.stringify(item))`)
- AND the confirm button icon MUST be `ContentSaveOutline`

#### Scenario: Widget rendering maps schema types to UI components

- GIVEN a schema with various property types
- THEN the following widget mappings MUST apply (via `resolveWidget()` in `fieldsFromSchema()`):
  - `type: 'string'` with no format/enum -> `widget: 'text'` -> `NcTextField` with `type="text"`
  - `type: 'string'` with `format: 'email'` -> `widget: 'email'` -> `NcTextField` with `type="email"`
  - `type: 'string'` with `format: 'uri'` -> `widget: 'url'` -> `NcTextField` with `type="url"`
  - `type: 'string'` with `enum` -> `widget: 'select'` -> `NcSelect` with enum options
  - `type: 'string'` with `format: 'date'` -> `widget: 'date'` -> `NcTextField` with `type="date"`
  - `type: 'string'` with `format: 'date-time'` -> `widget: 'datetime'` -> `NcTextField` with `type="datetime-local"`
  - `type: 'string'` with `maxLength > 255` or `format: 'textarea'` -> `widget: 'textarea'` -> native `<textarea>`
  - `type: 'number'` or `type: 'integer'` -> `widget: 'number'` -> `NcTextField` with `type="number"`
  - `type: 'boolean'` -> `widget: 'checkbox'` -> `NcCheckboxRadioSwitch` with `type="switch"`
  - `type: 'array'` with `items.enum` -> `widget: 'multiselect'` -> `NcSelect` with `:multiple="true"`
  - `type: 'array'` without `items.enum` -> `widget: 'tags'` -> `NcSelect` with `:multiple="true"` and `:taggable="true"`

#### Scenario: Field labels show required indicator and helper text

- GIVEN a field with `label: 'Title'`, `required: true`, `description: 'Enter a title'`
- THEN the label MUST render as `"Title *"` (with asterisk for required)
- AND when there is no error, helper text MUST show `"Enter a title"` (the field description)
- AND when there is an error (e.g., `errors.title = 'Title is required.'`), helper text MUST show the error with `error` styling

#### Scenario: Number fields convert string input to Number type

- GIVEN a field with `widget: 'number'`
- WHEN the user enters `"42"` in the NcTextField
- THEN `updateField` MUST be called with `Number("42")` -> `42`
- AND when the user clears the field (empty string), `updateField` MUST be called with `null`

---

### Requirement: REQ-DG-006 — CnFormDialog Client-Side Validation

CnFormDialog MUST run client-side validation on all resolved fields before emitting `@confirm`. Validation MUST check required, minLength, maxLength, pattern, minimum, and maximum constraints from the field's `validation` object.

#### Scenario: Required field validation prevents submission when empty

- GIVEN a field `{ key: 'title', label: 'Title', required: true }`
- AND `formData.title` is `null`, `undefined`, `''`, or (for arrays) `[]`
- WHEN the user clicks confirm
- THEN `validate()` MUST set `errors.title = 'Title is required.'`
- AND `validate()` MUST return `false`
- AND `executeConfirm()` MUST NOT emit `@confirm`
- AND `this.loading` MUST remain `false`

#### Scenario: String length validation enforces minLength and maxLength

- GIVEN a field with `validation: { minLength: 3, maxLength: 50 }`
- AND `formData.name = 'AB'` (2 characters)
- WHEN the user clicks confirm
- THEN `errors.name` MUST be `'Minimum 3 characters.'`
- AND for `formData.name = 'A'.repeat(51)`, `errors.name` MUST be `'Maximum 50 characters.'`

#### Scenario: Pattern validation uses RegExp test

- GIVEN a field with `validation: { pattern: '^[a-z-]+$' }`
- AND `formData.slug = 'My Slug!'` (contains uppercase and special chars)
- WHEN the user clicks confirm
- THEN `errors.slug` MUST be `'Invalid format.'`
- AND if the pattern is an invalid regex, the error MUST be silently skipped (try/catch)

#### Scenario: Number range validation enforces minimum and maximum

- GIVEN a field with `widget: 'number'` and `validation: { minimum: 0, maximum: 100 }`
- AND `formData.score = -5`
- WHEN the user clicks confirm
- THEN `errors.score` MUST be `'Minimum value is 0.'`
- AND for `formData.score = 150`, `errors.score` MUST be `'Maximum value is 100.'`

#### Scenario: Editing a field clears its error immediately

- GIVEN `errors.title = 'Title is required.'`
- WHEN `updateField('title', 'New Title')` is called
- THEN `this.$set(this.formData, 'title', 'New Title')` MUST be called
- AND `this.$delete(this.errors, 'title')` MUST be called to clear the error

---

### Requirement: REQ-DG-007 — CnFormDialog Slot Overrides at Three Levels

CnFormDialog MUST support three levels of slot-based customization: full form replacement, per-field replacement, and content injection before/after fields.

#### Scenario: #form slot replaces the entire auto-generated form

- GIVEN `#form` scoped slot is provided by the parent
- THEN the entire auto-generated field list MUST be replaced with the slot content
- AND the slot MUST receive scope: `{ fields: resolvedFields, formData, errors, updateField }`
- AND the parent can render completely custom form content using these scope props

#### Scenario: #field-{key} slot replaces a single auto-generated field

- GIVEN `#field-status` scoped slot is provided
- THEN only the `status` field MUST be replaced; all other fields render normally
- AND the slot MUST receive scope: `{ field, value: formData[field.key], error: errors[field.key], updateField }`
- AND the parent MUST call `updateField(field.key, newValue)` to update the form data

#### Scenario: #before-fields and #after-fields inject content around auto-generated fields

- GIVEN `#before-fields` and/or `#after-fields` slots are provided
- THEN `#before-fields` content MUST render before the first auto-generated field
- AND `#after-fields` content MUST render after the last auto-generated field
- AND the auto-generated fields MUST render normally between them

#### Scenario: #form-fields slot in CnIndexPage passes through to CnFormDialog

- GIVEN a CnIndexPage renders with a `#form-fields` slot
- THEN the slot content MUST be passed through to the built-in CnFormDialog's `#form` slot
- AND the slot scope `{ fields, formData, errors, updateField }` MUST be forwarded
- AND this is the standard pattern for consumer apps (e.g., OpenRegister's RegistersIndex uses `#form-fields` to render custom NcTextField and NcSelect fields)

#### Scenario: Field filtering via excludeFields, includeFields, and fieldOverrides props

- GIVEN `excludeFields = ['id', 'created']` and `schema` has properties `id`, `title`, `created`, `status`
- THEN `resolvedFields` MUST contain only `title` and `status` (excluded fields are filtered out)
- AND when `includeFields = ['title']`, only `title` MUST appear (whitelist mode)
- AND `fieldOverrides = { title: { label: 'Name', required: true } }` MUST merge overrides into the field definition via `Object.assign(field, overrides[key])`

---

### Requirement: REQ-DG-008 — CnAdvancedFormDialog — Tabbed Create/Edit with Properties Table and JSON Editor

CnAdvancedFormDialog MUST provide a richer editing experience with a tabbed interface: Properties tab (click-to-edit table), optional Metadata tab, and Data tab (CodeMirror JSON editor). It MUST use Bootstrap-Vue `BTabs`/`BTab` and be fixed to `size="large"`.

#### Scenario: Properties tab renders a click-to-edit table via CnPropertiesTab

- GIVEN `showPropertiesTable = true` (default)
- THEN the first tab MUST be labeled `"Properties"`
- AND it MUST render a `CnPropertiesTab` sub-component showing all schema properties as rows
- AND clicking a row MUST make it editable inline (for supported types: string, number, integer, boolean)
- AND property value changes MUST call `onPropertyValueUpdate({ key, value })` which calls `this.$set(this.formData, key, value)`

#### Scenario: Data (JSON) tab provides raw JSON editing via CodeMirror

- GIVEN `showJsonTab = true` (default)
- THEN a tab labeled `"Data"` MUST render containing a `CnDataTab` sub-component
- AND the JSON editor MUST show `this.jsonData` (initialized as `JSON.stringify(formData, null, 2)`)
- AND editing JSON MUST update `this.jsonData`, and if valid JSON, MUST sync to `this.formData` via `updateFormFromJson()`
- AND editing properties MUST sync to `this.jsonData` via `updateJsonFromForm()`
- AND an `isInternalUpdate` flag MUST prevent infinite update loops between the two sync directions

#### Scenario: Metadata tab visibility depends on edit mode by default

- GIVEN `showMetadataTab = null` (default)
- THEN `resolvedShowMetadataTab` MUST be `true` when `item` is provided (edit mode) and `false` when `item` is null (create mode)
- AND when visible, the tab MUST render a `CnMetadataTab` sub-component showing read-only item metadata

#### Scenario: Confirm validates JSON before emitting when Data tab is active

- GIVEN the Data tab is active (`this.activeTab === this.dataTabIndex`)
- AND the JSON editor contains invalid JSON (e.g., `"{ title: }"`)
- WHEN the user clicks confirm
- THEN `executeConfirm()` MUST check `this.isValidJson(this.jsonData)` and return early if false
- AND `@confirm` MUST NOT be emitted
- AND no error message is shown (the CodeMirror editor provides its own syntax highlighting)

#### Scenario: Tab slots allow replacing tab content while keeping the tab structure

- GIVEN `#tab-properties` scoped slot is provided
- THEN the Properties tab content MUST be replaced with the slot content
- AND the slot MUST receive scope: `{ formData, updateField, objectProperties, selectedProperty, handleRowClick, getPropertyDisplayName, getPropertyValidationClass, isPropertyEditable, validationDisplay }`
- AND similarly, `#tab-metadata` receives `{ item, formData }` and `#tab-data` receives `{ jsonData, updateJson, isValid, formatJson }`

#### Scenario: Actions bar supports left and right extension slots

- GIVEN `#actions-left` or `#actions-right` slots are provided
- THEN `#actions-left` content MUST render before the Cancel button in the dialog footer
- AND `#actions-right` content MUST render after the Confirm button
- AND CnFormDialog does NOT have these slots (only CnAdvancedFormDialog does)

---

### Requirement: REQ-DG-009 — CnMassDeleteDialog — Bulk Delete with Item Removal

CnMassDeleteDialog MUST show a list of items to delete with the ability to remove individual items before confirming. It MUST emit `@confirm` with an array of IDs.

#### Scenario: Review phase lists all items with remove buttons

- GIVEN `items = [{ id: '1', title: 'A' }, { id: '2', title: 'B' }, { id: '3', title: 'C' }]`
- WHEN CnMassDeleteDialog renders
- THEN all 3 items MUST be listed showing their names (via `getItemName()` fallback chain)
- AND each item row MUST have a remove button (tertiary NcButton with Close icon)
- AND an `NcNoteCard` with `type="warning"` MUST show the `warningText` prop above the list
- AND the item list MUST have `max-height: 300px` with `overflow-y: auto` for scrolling

#### Scenario: Removing items from the list before confirming

- GIVEN 5 items are shown in the list
- WHEN the user clicks the remove button on item `id: '3'`
- THEN `localItems` MUST be filtered to exclude `id: '3'`
- AND only 4 items MUST remain in the list
- AND the confirm button MUST remain enabled (still items to delete)

#### Scenario: Confirm button is disabled when all items are removed

- GIVEN the user has removed all items from the list (`localItems.length === 0`)
- THEN the confirm button MUST be disabled (`:disabled="loading || localItems.length === 0"`)
- AND an empty message MUST show: `emptyText` (default: `"No items selected for deletion."`)

#### Scenario: Confirm emits array of remaining item IDs

- GIVEN `localItems` contains items with IDs `['1', '4', '5']` (after user removed some)
- WHEN the user clicks confirm
- THEN `@confirm` MUST emit `['1', '4', '5']` (array of IDs from remaining localItems)

#### Scenario: Confirm button uses destructive error styling like CnDeleteDialog

- GIVEN the dialog is in confirm phase
- THEN the confirm button MUST have `type="error"` with `TrashCanOutline` icon
- AND the dialog size MUST be `"normal"` (larger than single-delete's `"small"`)

---

### Requirement: REQ-DG-010 — CnMassCopyDialog — Bulk Copy with Naming Patterns and Preview

CnMassCopyDialog MUST show all selected items with their current and new names based on the selected naming pattern, with per-item removal. It MUST emit `@confirm` with `{ ids, getName }` where `getName` is a function.

#### Scenario: All items show original-to-new name preview

- GIVEN `items = [{ id: '1', title: 'Report' }, { id: '2', title: 'Budget' }]`
- AND the selected pattern is `"copy-of"` (default)
- THEN each item row MUST show: `"Report"` -> `"Copy of Report"` and `"Budget"` -> `"Copy of Budget"`
- AND the same three pattern options MUST be available as in CnCopyDialog

#### Scenario: Pattern change updates all item previews simultaneously

- GIVEN 3 items are listed with pattern `"copy-of"`
- WHEN the user selects `"name-parens"` from the NcSelect
- THEN all 3 item previews MUST update to show `"{name} (Copy)"` pattern results

#### Scenario: Confirm emits ids array and getName function

- GIVEN `localItems` has items `[{ id: '1', title: 'A' }, { id: '2', title: 'B' }]` and pattern is `"name-copy"`
- WHEN the user clicks confirm
- THEN `@confirm` MUST emit `{ ids: ['1', '2'], getName: Function }`
- AND calling `getName({ title: 'A' })` MUST return `"A - Copy"`
- AND the `getName` function MUST capture the current `patternId` in a closure

#### Scenario: Items can be removed before confirming, like CnMassDeleteDialog

- GIVEN 4 items in the list
- WHEN the user removes 2 items
- THEN only 2 items MUST remain in the list and in the confirm payload
- AND the confirm button MUST be disabled when `localItems.length === 0`

---

### Requirement: REQ-DG-011 — CnMassExportDialog — Format Selection for Bulk Export

CnMassExportDialog MUST provide a format selector with configurable options and an optional description. It MUST emit `@confirm` with `{ format }`.

#### Scenario: Format selector shows available formats with default selection

- GIVEN `formats` prop is `[{ id: 'excel', label: 'Excel (.xlsx)' }, { id: 'csv', label: 'CSV (.csv)' }]` (default)
- AND `defaultFormat = 'excel'` (default)
- THEN the NcSelect MUST show `"Excel (.xlsx)"` as selected
- AND the NcSelect MUST have `:clearable="false"` (a format must always be selected)

#### Scenario: Custom formats can be provided via the formats prop

- GIVEN `formats = [{ id: 'json', label: 'JSON' }, { id: 'xml', label: 'XML' }, { id: 'pdf', label: 'PDF' }]`
- AND `defaultFormat = 'json'`
- THEN the NcSelect MUST show `"JSON"` as selected with all three options available

#### Scenario: Optional description text shows above the format selector

- GIVEN `description = 'Export 42 objects from Cases register'`
- THEN a paragraph with class `cn-mass-export__description` MUST render above the format field
- AND when `description` is empty string (default), the paragraph MUST NOT render (`v-if="description"`)

#### Scenario: Confirm emits the selected format ID

- GIVEN the user has selected `{ id: 'csv', label: 'CSV (.csv)' }`
- WHEN the user clicks confirm
- THEN `@confirm` MUST emit `{ format: 'csv' }`

#### Scenario: Dialog uses small size and Export icon

- GIVEN CnMassExportDialog renders
- THEN `NcDialog` MUST receive `size="small"`
- AND the confirm button MUST use `type="primary"` with `ExportIcon` (from `vue-material-design-icons/Export`)

---

### Requirement: REQ-DG-012 — CnMassImportDialog — File Upload with Options and Results Summary

CnMassImportDialog MUST handle file upload, configurable import options (toggle switches), and display a detailed results summary table with per-sheet statistics and expandable error details. It MUST emit `@confirm` with `{ file, options }`.

#### Scenario: File upload via hidden input and button trigger

- GIVEN the dialog is in form phase
- THEN a hidden `<input type="file">` MUST exist with `ref="fileInput"` and `:accept="acceptedTypes"` (default: `".json,.xlsx,.xls,.csv"`)
- AND an NcButton with `Upload` icon MUST trigger `$refs.fileInput.click()`
- AND when a file is selected, `selectedFile` MUST be set and the file name and formatted size MUST display

#### Scenario: Confirm button requires a file to be selected

- GIVEN `selectedFile` is `null`
- THEN the confirm button MUST be disabled (`:disabled="loading || !selectedFile || !canSubmit"`)
- AND the `canSubmit` prop (default: `true`) allows the parent to add additional submission conditions

#### Scenario: Import options render as toggle switches

- GIVEN `options = [{ key: 'validation', label: 'Enable validation', description: 'Validate against schema', default: true }]`
- THEN an `NcCheckboxRadioSwitch` with `type="switch"` MUST render for each option
- AND the switch MUST be initialized to `opt.default` (or `false` if not specified)
- AND toggling MUST call `setOption(key, value)` which uses `this.$set(this.optionValues, key, value)`

#### Scenario: Confirm emits file and options object

- GIVEN `selectedFile` is a `File` object and `optionValues = { validation: true, publish: false }`
- WHEN the user clicks confirm
- THEN `@confirm` MUST emit `{ file: File, options: { validation: true, publish: false } }`

#### Scenario: Results summary table shows per-sheet statistics with expandable errors

- GIVEN the parent calls `setResult({ success: true, summary: { 'Contacts': { found: 50, created: 30, updated: 15, unchanged: 3, errors: [{ row: 12, type: 'validation', error: 'Missing email' }] } } })`
- THEN a summary table MUST render with columns: Sheet, Found, Created, Updated, Unchanged, Errors
- AND the `"Contacts"` row MUST show: 50, 30, 15, 3, 1
- AND the errors count MUST have an expand button (ChevronDown icon)
- AND clicking the expand button MUST toggle `expandedErrors['Contacts']` showing a nested error table with columns: Row, Type, Message
- AND the error row MUST show: `12`, `validation`, `Missing email`

#### Scenario: Import dialog does NOT auto-close on success (unlike other dialogs)

- GIVEN the parent calls `setResult({ success: true, summary: {...} })`
- THEN the success NcNoteCard MUST render
- BUT the dialog MUST NOT auto-close (no `setTimeout` in `setResult`) because the user needs time to review the summary table
- AND when `hasErrors` is true (any sheet has errors), an NcNoteCard with `type="warning"` MUST show `partialSuccessText`

#### Scenario: #fields slot allows adding extra form controls

- GIVEN `#fields` scoped slot is provided
- THEN the slot content MUST render between the file upload row and the file type help section
- AND the slot MUST receive scope: `{ file: selectedFile }`
- AND this is used by consumer apps to add register/schema selectors that depend on the selected file

---

### Requirement: REQ-DG-013 — Dialog Open/Close Lifecycle via CnIndexPage

CnIndexPage MUST manage dialog visibility through data properties and route single-object actions (edit, copy, delete) from CnRowActions and mass actions from CnMassActionBar to the appropriate dialog components.

#### Scenario: Row action "Edit" opens CnFormDialog in edit mode

- GIVEN a CnIndexPage with `showFormDialog = true`
- WHEN a row action `{ id: 'edit' }` is triggered for an item
- THEN `actionTargetItem` MUST be set to the clicked item
- AND `showFormDialogVisible` MUST be set to `true`
- AND CnFormDialog MUST receive `:item="actionTargetItem"` (non-null = edit mode)

#### Scenario: Add button opens CnFormDialog in create mode

- GIVEN a CnIndexPage with `showFormDialog = true`
- WHEN the user clicks the Add button in CnActionsBar
- THEN `actionTargetItem` MUST be set to `null`
- AND `showFormDialogVisible` MUST be set to `true`
- AND CnFormDialog MUST receive `:item="null"` (null = create mode)

#### Scenario: useAdvancedFormDialog prop switches between CnFormDialog and CnAdvancedFormDialog

- GIVEN `useAdvancedFormDialog = true` on CnIndexPage
- THEN when the form dialog opens, `CnAdvancedFormDialog` MUST render (instead of `CnFormDialog`)
- AND both are gated by `v-if="showFormDialogVisible"` but only one is active based on `useAdvancedFormDialog`
- AND the ref name MUST be `"formDialog"` for both (so `setFormResult` works with either)

#### Scenario: Mass action triggers open the corresponding mass dialog

- GIVEN selected items exist and CnMassActionBar emits action events
- THEN `@show-delete` MUST set `showMassDeleteDialog = true` (renders CnMassDeleteDialog)
- AND `@show-copy` MUST set `showMassCopyDialog = true` (renders CnMassCopyDialog)
- AND `@show-export` MUST set `showExportDialog = true` (renders CnMassExportDialog)
- AND `@show-import` MUST set `showImportDialog = true` (renders CnMassImportDialog)
- AND mass dialogs receive `:items="selectedObjects"` (full objects for selected IDs)

#### Scenario: Dialog close resets visibility and target item

- GIVEN a single-object dialog is visible (e.g., `showSingleDeleteDialog = true`)
- WHEN the dialog emits `@close`
- THEN `showSingleDeleteDialog` MUST be set to `false`
- AND `actionTargetItem` MUST be reset
- AND the dialog MUST be removed from the DOM (via `v-if`)

---

### Requirement: REQ-DG-014 — i18n of Dialog Labels via Props

All dialog components accept pre-translated strings via props with English defaults. Components MUST NOT import `t()` from any specific app. Consumer apps pass translated strings at the call site.

#### Scenario: All common label props have English defaults

- GIVEN any dialog component
- THEN the following props MUST exist with these defaults:
  - `cancelLabel: 'Cancel'`
  - `closeLabel: 'Close'`
  - `confirmLabel: 'Delete' | 'Copy' | 'Create'/'Save' | 'Export' | 'Import'` (varies by dialog)
  - `successText` with a sensible English default (e.g., `'Item successfully deleted.'`)
  - `dialogTitle` with a sensible English default (e.g., `'Delete Item'`)

#### Scenario: Consumer app passes translated labels

- GIVEN a Dutch-language consumer app using OpenRegister
- THEN the app MUST pass translated props:
  ```html
  <CnDeleteDialog
    :dialog-title="t('openregister', 'Item verwijderen')"
    :warning-text="t('openregister', 'Weet u zeker dat u \"{name}\" permanent wilt verwijderen?')"
    :cancel-label="t('openregister', 'Annuleren')"
    :close-label="t('openregister', 'Sluiten')"
    :confirm-label="t('openregister', 'Verwijderen')"
    :success-text="t('openregister', 'Item succesvol verwijderd.')" />
  ```

#### Scenario: CnMassImportDialog has the most label props for full i18n coverage

- GIVEN CnMassImportDialog
- THEN the following additional label props MUST exist beyond the common set:
  - `sheetLabel: 'Sheet'`, `foundLabel: 'Found'`, `createdLabel: 'Created'`
  - `updatedLabel: 'Updated'`, `unchangedLabel: 'Unchanged'`, `errorsLabel: 'Errors'`
  - `summaryTitle: 'Import Summary'`, `supportedFormatsLabel: 'Supported file types:'`
  - `selectFileLabel: 'Select File'`, `loadingText: 'Importing data...'`
  - `partialSuccessText: 'Import completed with errors...'`

---

### Requirement: REQ-DG-015 — Accessibility: Focus Trap, ARIA, and Dismissal Prevention During Loading

Every Cn dialog MUST render through the shell of REQ-DG-022, which MUST give the dialog `role="dialog"` and
`aria-modal="true"`, MUST label it with `aria-labelledby` pointing at the visible title `h2` (so the accessible name is
the title only, announced once, never the kicker or the subtitle), MUST trap the focus inside the dialog while it is
open, MUST return the focus to the element that opened it when it closes, and MUST close on Escape. Dialogs MUST prevent
dismissal while loading to avoid interrupting in-progress operations.

#### Scenario: The dialog is labelled by its title
- GIVEN CnConfirmDialog with `kicker="Permits team"` and `name="Remove member"`
- WHEN it renders
- THEN the dialog element has `aria-labelledby` set to the id of the visible `h2` "Remove member"
- AND the accessible name is "Remove member", without "Permits team"
- AND no second, visually hidden heading with the same text is in the accessibility tree

@e2e a screen reader name check: the open dialog's accessible name is its title only

#### Scenario: NcDialog provides focus trap and dialog role
- GIVEN any Cn dialog renders through the shell
- THEN the container underneath the shell (NcDialog, or NcModal per design D2) MUST provide `role="dialog"` and `aria-modal="true"`
- AND focus trapping and focus return MUST be inherited from it, not re-implemented in the shell

@e2e exclude inherited behaviour of the Nextcloud container; asserted in tests/a11y/CnDialogShell.a11y.spec.js (role and aria-modal), the journey is the next scenario

#### Scenario: Focus is trapped and returns to the trigger
- GIVEN a dialog opened from a button
- WHEN the user presses Tab past the last focusable element
- THEN the focus moves to the first focusable element in the dialog
- AND when the dialog closes the focus is back on the button that opened it

@e2e tabbing past the last control wraps inside the dialog and closing returns focus to the trigger

#### Scenario: Escape closes the dialog
- GIVEN an open dialog that is not loading
- WHEN the user presses Escape
- THEN the dialog emits `closing` and closes

@e2e Escape closes an open dialog

#### Scenario: Dialog cannot be closed while loading
- GIVEN `this.loading = true` (confirm has been clicked, waiting for setResult)
- THEN the close button in the header MUST be disabled
- AND clicking the backdrop MUST NOT close the dialog
- AND pressing Escape MUST NOT close the dialog

@e2e exclude timing a pending request in the browser adds nothing over the unit test; asserted in tests/components/CnDialogShell.spec.js (noClose while loading, Escape ignored)

#### Scenario: Mass action dialogs have accessible remove buttons
- GIVEN CnMassDeleteDialog or CnMassCopyDialog shows a list of items
- THEN each remove button MUST have `:aria-label="removeLabel"` (default: `"Remove from list"`)
- AND the remove button MUST be `type="tertiary"` with a `Close` icon

@e2e exclude unchanged from the base spec; asserted in the existing mass dialog unit tests

#### Scenario: Form fields use associated labels and IDs
- GIVEN CnFormDialog renders a textarea or select field
- THEN the `<label>` MUST have `:for="'cn-form-' + field.key"` matching the field's `:id="'cn-form-' + field.key"`
- AND NcTextField components MUST receive `:label` prop which renders an associated label internally
- AND NcCheckboxRadioSwitch MUST have its label text as slot content

@e2e exclude unchanged from the base spec; asserted in the existing CnFormDialog unit tests

### Requirement: A property bound to a concept scheme becomes a coded select field

`fieldsFromSchema` SHALL give a property carrying `conceptScheme` or
`x-openregister-concepts` the widget `select` and a `codeList` tag with
the property key, `multiple: false`, the `store` and the
`contextProperty` from `x-openregister-concepts` when present. An array
whose `items` carry the binding SHALL get the widget `multiselect` and
`multiple: true`. The function SHALL NOT make a request. A property
without a binding SHALL be derived exactly as before.

#### Scenario: A category bound by the simple spelling

- GIVEN a schema property `categorie` of type string with `conceptScheme: "woo-categorieen"`
- WHEN `fieldsFromSchema` runs
- THEN the `categorie` field has widget `select`
- AND `codeList` names property `categorie` with `multiple` false

#### Scenario: Several themes bound through the annotation

- GIVEN a property `themas` of type array whose items carry `x-openregister-concepts: { scheme: "https://example.org/thema", store: "notation" }`
- WHEN `fieldsFromSchema` runs
- THEN the `themas` field has widget `multiselect`
- AND `codeList` has `multiple` true and `store` "notation"

### Requirement: A coded field offers the options OpenRegister serves

For a field with a `codeList` tag, `CnFormDialog` SHALL request
`/index.php/apps/openregister/api/vocabulary/options` with the dialog's
schema, the property key and the user's language, SHALL offer the
returned options in their order with their labels, and SHALL store the
option's `value` as a string, or an array of strings for a multiselect.
When the request fails or returns nothing, the field SHALL fall back to
a text input with a line saying the list could not be loaded.

#### Scenario: A clerk picks a category

- GIVEN a publication schema whose `categorie` property is bound to the scheme "Woo-categorieën"
- WHEN a clerk opens the create dialog and opens the `categorie` select
- THEN it lists the scheme's current categories by their Dutch labels
- AND choosing "Klachten" stores that concept's uri in `categorie`

#### Scenario: The list cannot be loaded

- GIVEN the options request fails
- WHEN the clerk opens the create dialog
- THEN `categorie` is a text input with a line saying the list could not be loaded

### Requirement: A value no longer offered still shows by its label

When a record holds a coded value that is not among the options,
`CnFormDialog` SHALL resolve its label through OpenRegister's concept
resolution route, SHALL show it selected with a note that it is no
longer offered, and SHALL keep it until the user changes it.

#### Scenario: An old dossier keeps its retired category

- GIVEN a 2019 record whose `categorie` holds a category retired in 2024
- WHEN a clerk opens it for editing
- THEN `categorie` shows the retired category's label with "no longer offered"
- AND saving without touching it keeps the value

### Requirement: A context-bound field follows the field it depends on

When a coded field's binding names a `contextProperty`, `CnFormDialog`
SHALL send that field's current value as `context` and SHALL request the
options again whenever it changes. A chosen value that is not in the new
options SHALL be kept and marked as not offered for the new context.

#### Scenario: The category list follows the case type

- GIVEN `categorie` bound with `contextProperty: "zaaktype"`
- WHEN the clerk changes `zaaktype` from "Melding" to "Vergunning"
- THEN the `categorie` options are requested again with context "Vergunning"
- AND the select offers the categories for permits

### Requirement: A property shows or hides itself by another field's value

`fieldsFromSchema` SHALL turn a property's `x-openregister-visible-when`
into a field condition. `CnFormDialog` and `CnFormPage` SHALL evaluate it
with the shared local predicate on every change, SHALL hide the field
while it fails, and SHALL leave a hidden field out of the payload. A
condition naming an `endpoint` or a `source` SHALL be ignored when it
comes from a schema. The existing field condition shapes of
`CnFormDialog` SHALL keep working.

#### Scenario: A complaint asks for its category

- GIVEN a Request schema whose `complaintCategory` carries `x-openregister-visible-when: { field: "requestType", op: "eq", value: "Klacht" }`
- WHEN a KCC employee opens New request and picks "Klacht" as the request type
- THEN the Complaint category field appears
- AND picking "Vraag" hides it again

#### Scenario: A hidden field is not sent

- GIVEN the employee filled in a category and then switched to "Vraag"
- WHEN she saves
- THEN the payload carries no `complaintCategory`

### Requirement: A property is required by another field's value

`fieldsFromSchema` SHALL turn `x-openregister-required-when` into a field
condition. While it holds, both forms SHALL mark the field required and
SHALL refuse to send the form with the field empty, naming the field.

#### Scenario: A complaint cannot be saved without a category

- GIVEN `complaintCategory` carries `x-openregister-required-when` on `requestType` equal to "Klacht"
- WHEN the employee picks "Klacht" and saves without a category
- THEN the form stays open and says Complaint category is required

### Requirement: A dependent property offers only the allowed values

For a property carrying `x-openregister-dependent-values`, both forms
SHALL offer only the values its `allowed` table lists for the
controlling field's current value, SHALL offer every value when the table
has no row for it, and SHALL clear a chosen value that falls outside the
list when the controlling field changes.

#### Scenario: Only open-source licences for open source

- GIVEN a module schema whose `licence` carries dependent values controlled by `licentietype`
- WHEN an editor sets the licence type to "Open source"
- THEN the licence select offers only the open-source licences
- AND switching to "Closed source" clears a licence chosen before

### Requirement: A host adds required fields at runtime

`CnFormDialog` and `CnFormPage` SHALL accept `requiredFields`, merge it
with the schema's `required` for marking and checking, and `CnIndexPage`
SHALL pass it from `config.requiredFields` or a host-provided map keyed
by schema.

#### Scenario: One administration requires a cost centre

- GIVEN shillinq passes `requiredFields: ["costCenterCode"]` for supplier invoices in Gemeente Voorbeeld
- WHEN a bookkeeper opens New supplier invoice
- THEN Cost centre is marked required and an empty one is refused before sending

### Requirement: A rule refusal lands under the fields it names

When OpenRegister refuses a save with rule entries that carry
`properties` and a `message`, the form SHALL show each message under
every named field and SHALL stay open. An entry naming no property SHALL
show as the form-level message.

#### Scenario: The server's reason under the field

- GIVEN an administered validation on supplier invoices naming `costCenterCode` with the message "Elke inkoopfactuur wordt op een kostenplaats verantwoord"
- WHEN a save without a cost centre reaches the server and is refused
- THEN that sentence appears under Cost centre

### Requirement: An administrator sets conditions without code

The property editor of `CnSchemaFormDialog` SHALL offer Show when and
Required when, each picking another property of the schema, an operator
and a value, and SHALL write the matching annotation on the property.
Clearing a condition SHALL remove its key.

#### Scenario: A functional administrator adds a rule

- GIVEN an administrator editing the Request schema in OpenRegister
- WHEN she sets Show when on Complaint category to Request type equals Klacht and saves
- THEN the property carries `x-openregister-visible-when`
- AND the next New request form follows it

### Requirement: The local predicate is exported from the package root

`evaluateVisibleWhenLocal` and `isLocallyDecidableVisibleWhen` SHALL be
exported from `@conduction/nextcloud-vue`'s root entry.

#### Scenario: An embed imports the predicate

- GIVEN a portal embed that imports `evaluateVisibleWhenLocal` from `@conduction/nextcloud-vue`
- WHEN it is built
- THEN the import resolves without a deep path

### Requirement: A board dialog shows one close button

A dialog in the board look SHALL show only the board header's close button, also when it is opened with `spawnDialog`
and NcButton's stylesheet loads after the library's.

#### Scenario: The generate invoices wizard

- **GIVEN** a `CnWizardDialog` with `look="board"` opened with `spawnDialog`, and NcButton's display rule loaded after the library stylesheet
- **WHEN** the dialog opens
- **THEN** one close button is visible, and it closes the dialog

### Requirement: A board dialog is top-aligned above a phone

Above 600px a board-look dialog SHALL sit with its top edge `--cn-dialog-top` (default 88px) below the top of the
screen, not centred. At 600px and below it SHALL stay the bottom sheet.

#### Scenario: Desktop

- **GIVEN** a board CnDialog at 1440x900
- **WHEN** it opens
- **THEN** its container's top is at 88px

### Requirement: REQ-DG-010 — Schema-driven icon field widget

`CnFormDialog` SHALL render a field as an icon picker when its field definition declares `widget: 'icon'`. The dialog SHALL mount `CnIconPicker` bound to the field's value in `formData` and SHALL forward the field's icon configuration — `iconSources` → the picker's `sources`, plus `allowCustomSvg`, `catalogues`, and `searchable` when present. The addition SHALL be purely additive: fields without `widget: 'icon'` are unaffected.

#### Scenario: Icon widget renders the picker
- **GIVEN** a `CnFormDialog` field definition with `{ key: 'icon', widget: 'icon', iconSources: ['mdi','fontawesome'] }`
- **WHEN** the dialog renders that field
- **THEN** a `CnIconPicker` is mounted with `sources` equal to `['mdi','fontawesome']`
- **AND** the picker is bound to `formData.icon`

#### Scenario: Selecting an icon updates form data
- **GIVEN** a rendered `widget: 'icon'` field
- **WHEN** the user selects an icon in the picker
- **THEN** `formData` for that field key holds the selected icon value
- **AND** confirming the dialog emits the icon value in the create/edit payload

#### Scenario: Custom SVG forwarded through the field definition
- **GIVEN** a field definition with `{ widget: 'icon', allowCustomSvg: true }`
- **WHEN** the dialog renders that field
- **THEN** the mounted `CnIconPicker` has custom-SVG authoring enabled

### Requirement: A child-records field edits another schema's records inside the form

`CnFormDialog` and `CnFormPage` SHALL render a `child-records` field for
a property that is an array of references carrying `inversedBy`, or for a
field naming the widget with its `schema` and `parentField`. The field
SHALL show the children as a table with Add row, inline editing of its
columns, a row dialog for the other fields, and Remove. On an existing
parent it SHALL load the children whose `parentField` names the parent.

#### Scenario: An order with its lines

- GIVEN an Order schema whose `lines` property references OrderLine with `inversedBy: "order"`
- WHEN a buyer opens New order, adds three lines in the table and submits
- THEN the order is saved
- AND three OrderLine records exist, each pointing at the order

#### Scenario: Editing a line of an existing order

- GIVEN an existing order with three lines
- WHEN the buyer opens it, changes the quantity on line 2 and removes line 3
- THEN after saving, line 2 has the new quantity and line 3 no longer exists

### Requirement: Children are saved after the parent in two requests

After the parent is saved, the form SHALL send every new and changed
child in one bulk save to the child schema with the reference to the
parent set, and every removed child in one bulk delete. A child that is
not saved SHALL be named in the result with the reason, and the parent
SHALL stay saved. The form SHALL NOT send children nested in the
parent's payload.

#### Scenario: One line refused

- GIVEN the buyer may not write one of the lines
- WHEN she saves the order
- THEN the order is saved and the result names that line as not saved, with the reason

### Requirement: Rows are validated before anything is sent

Each row SHALL be checked against the child schema's required fields and
constraints before the parent is saved. A failing row SHALL block the
submit and SHALL name its row number and field.

#### Scenario: A line without a product

- GIVEN line 2 has no product while Product is required on OrderLine
- WHEN the buyer submits
- THEN nothing is saved and the form says row 2 needs a product

### Requirement: REQ-DG-016 Local draft recovery

`CnFormDialog` SHALL persist the form values locally, debounced, under a key
made of app id, schema, object id or `new`, and user id. On open with a stored
draft newer than the object's `updated`, it SHALL show a recovery bar with
Restore and Discard. A successful save or Discard SHALL clear the entry. An
entry older than 7 days SHALL be ignored.

#### Scenario: Closed tab, values back

- **GIVEN** a create form where the user typed a title and closed the tab
- **WHEN** the same create form opens for the same user
- **THEN** the recovery bar shows and Restore fills the title back in

#### Scenario: Another user, no draft

- **GIVEN** a stored draft written by user A
- **WHEN** user B opens the same form in the same browser
- **THEN** no recovery bar shows

#### Scenario: Save clears the draft

- **GIVEN** a restored draft
- **WHEN** the user saves successfully
- **THEN** the storage entry is gone and a reopen shows no bar

@e2e include Type into a create form, reload the page, reopen the form; assert the recovery bar and the restored value; save; reopen; assert no bar.

### Requirement: REQ-DG-017 Server-side draft

With `allowDraft: true` and a schema field named by `draftField` (default
`isDraft`), `CnFormDialog` SHALL render a Save draft button. Save draft SHALL
skip required-field validation, set the draft field to `true` and save through
the store. Opening a draft object SHALL show a Publish button that runs full
validation and sets the draft field to `false`. Without `allowDraft` or
without the field, no draft controls SHALL render.

#### Scenario: Draft saved without required fields

- **GIVEN** `allowDraft: true`, a schema requiring `title` and `case`, and only `title` filled
- **WHEN** the user chooses Save draft
- **THEN** the object is saved with `isDraft: true` and `draft-saved` is emitted

#### Scenario: Publish enforces validation

- **GIVEN** a draft object missing `case`
- **WHEN** the user chooses Publish
- **THEN** the dialog shows the required-field error and no request is sent

#### Scenario: No field, no button

- **GIVEN** `allowDraft: true` on a schema without `isDraft`
- **WHEN** the dialog renders
- **THEN** no Save draft button renders

@e2e include Open a create dialog with `allowDraft` on a schema with `isDraft`; fill one field; Save draft; assert the saved object; reopen; Publish; assert the validation error.

### Requirement: REQ-DG-018 Saved indicator

`CnFormDialog` and `CnFormPage` SHALL show a footer indicator reading Saving
while a local write is pending and Saved with a relative time after it lands,
in an `aria-live="polite"` region, using Nextcloud CSS variables only.

#### Scenario: Indicator follows the write

- **GIVEN** an open form
- **WHEN** the user types and the debounce elapses
- **THEN** the indicator reads Saving, then Saved, and the live region announces once per change

@e2e include Type into a form; assert the indicator text moves to Saved.

### Requirement: The schema-driven dialog renders file properties

`fieldsFromSchema` SHALL map a property of `type: "file"` to a file
field, and an array whose items are files to a file field taking several
files. The field SHALL take its accepted types from the property's
`allowedTypes` and its size limit from `maxSize`. `CnFormDialog` SHALL
render it with `CnFileField`.

#### Scenario: A clerk attaches the signed decision

- GIVEN a Decision schema with a `signedCopy` property of `type: "file"` allowing `application/pdf`
- WHEN a clerk opens New decision
- THEN Signed copy is a file field that offers PDF files only

### Requirement: A file field takes several files and dropped files

A file field for an array SHALL keep a list of files, each shown with
its name, size and a remove button, and SHALL accept files dropped on its
area as well as picked.

#### Scenario: Three photos of the damage

- GIVEN a damage report form with a `photos` field for several files
- WHEN a resident drops three photos on the field
- THEN the field lists three photos
- AND removing one leaves two

### Requirement: Files over the inline cap are uploaded after save

A file under the field's inline cap SHALL be sent with the form as it is
today. A larger file SHALL be held and uploaded to the saved object's
files with progress once the object exists, and its reference written on
the property. A failed upload SHALL leave the object saved, SHALL name
the file as not uploaded and SHALL offer Retry.

#### Scenario: A 12 MB drawing

- GIVEN a permit form with a `drawing` file field and an inline cap of 1 MB
- WHEN an applicant attaches a 12 MB PDF and submits
- THEN the permit is saved, the drawing uploads with a progress bar, and the saved permit carries the drawing

#### Scenario: An upload that fails

- GIVEN the upload of the drawing fails
- WHEN the form finishes
- THEN it says the permit is saved and the drawing is not, with Retry

### Requirement: A field can take a photo from the camera

A file field with `capture` SHALL open the device camera on a phone
through the file input's `capture` attribute. Where that does not apply
and a camera is available, the field SHALL offer Take photo, which SHALL
start the camera only then, show a live preview with Capture, Retake and
Use photo, put the photo into the field as a file, and stop the camera
when closed.

#### Scenario: A parking receipt photographed on a phone

- GIVEN humaniq's expense form whose receipt field has `capture: "environment"`
- WHEN an employee taps the receipt field on her phone
- THEN the phone's camera opens and the photo lands in the field

#### Scenario: A webcam snapshot on a laptop

- GIVEN the same form on a laptop with a webcam
- WHEN the employee chooses Take photo, then Capture and Use photo
- THEN the receipt field holds the photo
- AND the camera light goes off

### Requirement: A field is filled in from another answer

`CnFormPage` and `CnFormDialog` SHALL accept `assign` rules on a field,
each a local condition and a value (a literal, `@answer.<field>` or a
sentinel token). When an answer a rule reads changes, the first rule
whose condition holds SHALL set the field. Once the user edits the field
by hand, its rules SHALL NOT overwrite it until the form is reset.

#### Scenario: The currency follows the country

- GIVEN a field `currency` with an assign rule setting "EUR" when `country` equals "NL"
- WHEN an applicant picks the Netherlands
- THEN Currency shows EUR
- AND the field says it was filled in from Country

#### Scenario: Typing wins

- GIVEN the applicant then typed "USD" into Currency
- WHEN she changes Country to Belgium
- THEN Currency still shows USD

### Requirement: A default is resolved from the user or the record

A field's `default` SHALL accept `@me`, `@me.displayName`, `@me.email`,
`@today`, `@now` and, when the form opens from a record,
`@object.<field>`, resolved once when the form opens. A value supplied by
`initialValue` SHALL win over a default.

#### Scenario: The applicant's e-mail is already there

- GIVEN a permit form whose `email` field has `default: "@me.email"`
- WHEN a signed-in resident opens it
- THEN E-mail shows her Nextcloud e-mail address

### Requirement: A field is calculated by the host

`CnFormPage` SHALL accept a `calculate` function and SHALL call it for a
field declaring `calculate.inputs` when one of those answers changes,
after a quiet period, writing the result into the read-only field. A
failed calculation SHALL keep the last value and say it could not be
calculated.

#### Scenario: The fee follows the size

- GIVEN a `fee` field calculated from `size` by the host's rule set
- WHEN the applicant changes the size from 50 to 120 square metres
- THEN Fee shows the new amount without a page reload

### Requirement: Unmet conditions are shown beside submit

`CnFormPage` SHALL render a host-provided `unmetConditions` list above
the submit button and, with `blockSubmit`, SHALL disable submit while the
list is not empty, using the first message as the reason.

#### Scenario: A loan form explains why it waits

- GIVEN the host reports "Het inkomen is te laag voor deze regeling" with `blockSubmit`
- WHEN the applicant looks at the form
- THEN the sentence shows above Submit and Submit is disabled with that sentence as its reason

### Requirement: REQ-DG-020 Duration widget

`CnFormDialog` and `CnFormPage` SHALL select a `duration` widget for a
property with `type: string` and `format: duration`, and SHALL accept it by
name in a field override. The widget SHALL render a number input and a unit
select, each with `inputLabel`, SHALL read the largest whole unit from the
stored ISO 8601 value and SHALL write the canonical string for the chosen
unit. A value that does not reduce to one unit SHALL render as read-only ISO
text with an edit toggle. An empty input SHALL write `null`.

#### Scenario: Days in, days out

- **GIVEN** a property `handlingTerm` with `format: duration` and stored value `P56D`
- **WHEN** the form opens
- **THEN** the widget shows 56 and days, and changing it to 8 weeks saves `P8W`

#### Scenario: Mixed value is not rounded

- **GIVEN** a stored value `P1DT2H`
- **WHEN** the form opens
- **THEN** the widget shows the ISO text read-only with an edit toggle and saves it unchanged when untouched

#### Scenario: Cleared writes null

- **GIVEN** a stored value `PT4H`
- **WHEN** the user clears the number and saves
- **THEN** the payload carries `null` for the property

@e2e include Open the case type form with a duration field; change 56 days to 8 weeks; save; assert the payload `P8W`.

### Requirement: REQ-DG-021 Sub-objects widget

`CnFormDialog` and `CnFormPage` SHALL provide a `sub-objects` widget for a
property of `type: array` whose `items` is an object schema, selected by
`x-widget: sub-objects` on the property or by a field override; the default
for such a property SHALL stay `json`. The widget SHALL render the rows as a
table with one column per item property up to `maxColumns`, and SHALL offer
Add, Edit, Duplicate, Move up, Move down and Remove. Edit SHALL open a nested
`CnFormDialog` over `items`. Per-row `items.required` SHALL be validated
before Save, naming the row. Reorder SHALL rewrite an `order` property when
`items.properties` declares one.

#### Scenario: Statuses as rows

- **GIVEN** a property `statuses` with `x-widget: sub-objects` and items `{ name, key, color, order }` with `required: [name, key]`
- **WHEN** the form opens with three stored rows
- **THEN** a table shows three rows with name, key, color and order columns and an Add row button

#### Scenario: Missing required value names the row

- **GIVEN** the second row without a `key`
- **WHEN** the user clicks Save
- **THEN** Save is blocked and the message names row 2 and the field key

#### Scenario: Move down rewrites order

- **GIVEN** rows with `order` 1, 2, 3
- **WHEN** the user moves the first row down
- **THEN** the payload carries the rows in the new sequence with `order` 1, 2, 3 reassigned

#### Scenario: Default stays json

- **GIVEN** an array-of-objects property without `x-widget` and without an override
- **WHEN** the form opens
- **THEN** the `json` widget renders as before

@e2e include Open a form with a sub-objects field; add a row through the nested dialog; move it up; save; assert the array order and the `order` values in the payload.

### Requirement: The copy dialog lists the links a copy can take along

When a page declares `config.copy.include`, `CnCopyDialog` SHALL list, for
each included kind (`relationRows`, `incoming`, `files`), the source's
linked items by title with a count, each kind ticked by default. The user
SHALL be able to untick any kind. A kind the page does not include SHALL
NOT be listed. A page without `config.copy.include` SHALL show the dialog
as before this change.

#### Scenario: An architect copies an application with its users

- GIVEN the Applications page declares `copy.include: ["incoming", "relationRows"]`
- AND the application "Zaaksysteem X" is used by 12 organisations and has 3 connections
- WHEN the architect chooses Copy on it
- THEN the dialog lists "Used by 12" and "Connections 3", both ticked

#### Scenario: A page that did not opt in is unchanged

- GIVEN a page without `copy.include`
- WHEN the user opens Copy
- THEN the dialog asks for the name pattern only

### Requirement: A copy with links is one OpenRegister request

A copy that takes any link along SHALL be made by one request to
OpenRegister's copy endpoint, carrying the new name and the ticked kinds.
The library SHALL NOT create links from the browser one by one. The
result phase SHALL show the per-link outcome the server returned and link
to the new object. A single-valued reference on another object SHALL NOT
be moved to the copy.

#### Scenario: The copy is used by the same organisations

- GIVEN the copy from the previous scenario was confirmed
- WHEN the architect opens the new application "Zaaksysteem X (kopie)"
- THEN it is used by the same 12 organisations
- AND "Zaaksysteem X" is still used by those 12 as well

#### Scenario: A link the user may not write is named

- GIVEN one of the 12 organisations is one the architect may not change
- WHEN the copy completes
- THEN the result lists that organisation as not linked, with the reason

### Requirement: Without the server copy, links are shown and not copied

When OpenRegister does not offer the copy endpoint, the dialog SHALL show
the link list read-only with a note that links are not copied, and SHALL
copy the fields only, as before this change.

#### Scenario: An older OpenRegister

- GIVEN an OpenRegister without the copy endpoint
- WHEN the architect copies an application on a page with `copy.include`
- THEN the dialog says the links will not be copied
- AND the copy carries the fields only

### Requirement: A page forwards its form-draft settings to the forms it opens

`CnIndexPage` and `CnDetailPage` SHALL take `draftAppId`, `allowDraft` and `draftField` and SHALL forward them to every `CnFormDialog` they open. `allowDraft` SHALL reach a create form as given, and an edit form only when the record's `draftField` is true.

#### Scenario: The edit form keeps its draft under the app's key

- **GIVEN** a detail page with `draftAppId: "dossiq"`
- **WHEN** the user opens the record's edit form
- **THEN** the form SHALL receive `draftAppId` "dossiq"

#### Scenario: Save draft is not offered on a record in use

- **GIVEN** a page with `allowDraft: true` and a record whose `isDraft` is false
- **WHEN** the user opens the record's edit form
- **THEN** the form SHALL NOT offer "Save draft"
- **AND** the create form of the same page SHALL offer it

### Requirement: Dialogs follow the app's board look

`CnAppRoot` SHALL provide the resolved board-look value (`"nextcloud"` or
`"board"`, from the manifest's `look` key defined by
`screens-chrome-parity`) as `cnLook`, and a page whose `config.look` differs
SHALL provide its own value to its descendants. Every `Cn*` dialog SHALL take
a `look` prop; when the prop is unset the dialog SHALL use the injected
`cnLook`, and when nothing is injected it SHALL render the Nextcloud look. A
dialog in the board look SHALL put the class `cn-look-board` on its own
container, because the container is teleported out of CnAppRoot.

#### Scenario: Nothing set keeps the Nextcloud dialog

- **GIVEN** an app whose manifest has no `look` key
- **WHEN** it opens CnDeleteDialog
- **THEN** the dialog renders as `NcDialog size="small"` with the warning note card, as before

#### Scenario: The manifest key reaches a dialog opened from app code

- **GIVEN** a manifest with `look: "board"`
- **WHEN** app code opens CnFormDialog without a `look` prop
- **THEN** the dialog container carries `cn-look-board` and renders the board header, width and footer

#### Scenario: The prop wins over the app

- **GIVEN** a manifest with `look: "board"`
- **WHEN** a dialog is opened with `look="nextcloud"`
- **THEN** that dialog renders the Nextcloud look

### Requirement: A dialog takes one of four widths

In the board look every `Cn*` dialog SHALL take `width` (`"confirm"`,
`"form"`, `"wizard"` or `"browse"`) and SHALL render 560px, 640px, 720px or
1120px wide respectively, capped at the viewport minus 32px. `browse` is the
search-and-pick dialog with a filter column beside its results, as the board
learniq/LqOpenLesmateriaal draws it. When `width` is unset the
dialog SHALL use its component default (confirm for single delete, copy,
mass delete and save view; form for form, rich submit, mass copy, mass
export and support; wizard for tabbed, advanced and schema forms, mass
import, CnWizardDialog and CnExportWizard). No other width SHALL be
reachable through these props.

#### Scenario: A delete confirmation is 560 wide

- **GIVEN** the board look on a 1440px viewport
- **WHEN** CnDeleteDialog opens
- **THEN** the dialog container is 560px wide

#### Scenario: A form app overrides to the wizard width

- **GIVEN** the board look
- **WHEN** CnFormDialog opens with `width="wizard"`
- **THEN** the container is 720px wide

#### Scenario: A phone gets the full width minus the gutter

- **GIVEN** the board look on a 390px viewport
- **WHEN** CnFormDialog opens
- **THEN** the container is 358px wide

### Requirement: A dialog can carry an eyebrow and a subtitle

Every `Cn*` dialog SHALL take `eyebrow` and `subtitle` (both default empty);
`eyebrow` is the alias of the dialog shell's `kicker` (dialog-shell
REQ-DG-023). A non-empty eyebrow SHALL render above the title as 13px/600
text in `--color-text-maxcontrast`, in the case it was written in (no
uppercase transform, no letter spacing by default; theme hooks
`--cn-dialog-eyebrow-color`, `--cn-dialog-eyebrow-transform` and
`--cn-dialog-eyebrow-tracking`), 4px above the title. A non-empty subtitle
SHALL render under the title as 14px text in `--color-text-maxcontrast`. The
eyebrow SHALL NOT be a heading and SHALL NOT be part of the dialog's
accessible name. Both props SHALL render in the Nextcloud look too, since the
shell header holds in both looks (dialog-shell REQ-DG-022; amended 29 Nov
2026).

#### Scenario: Context above the title

- **GIVEN** CnFormDialog with `eyebrow="Convert · PQ-2026-0417"` and `subtitle="Event permit for the Parkstraat street party"` in the board look
- **WHEN** it opens
- **THEN** the eyebrow sits above a 20px bold h2, the subtitle under it, and the dialog's accessible name is the title only

### Requirement: The board dialog frame

In the board look a `Cn*` dialog SHALL render: a container with radius 12px
and the shadow `0 12px 40px` at 28% of the text colour; a header row with
padding 22px 24px 0 holding the eyebrow, a 20px/700 h2 and the subtitle on
the left and a 36px round close button (20px icon, transparent ground) on
the right; a body with padding 20px 24px and an 18px gap between blocks;
and a footer with padding 16px 24px, a 1px top border in
`--color-border`, right-aligned buttons 40px high with a 10px gap. The
dimmed page behind it SHALL use the text colour at 45% opacity.

#### Scenario: The frame matches the delete board

- **GIVEN** CnDeleteDialog in the board look
- **WHEN** it renders in a browser next to `opencatalogi/OcPublicatieVerwijderen`
- **THEN** the title baseline, the close button and the footer hairline sit within 2px of the board

#### Scenario: The close button still respects loading

- **GIVEN** a board dialog with `loading` true
- **WHEN** the user presses the close button or Escape
- **THEN** the dialog stays open, as REQ-DG-015 requires

### Requirement: The footer order is fixed

In the board look a `Cn*` dialog footer SHALL render, left to right: an
optional tertiary region aligned to the far left, Cancel as an outlined
secondary button, and the primary action rightmost with a 16px or 18px
icon before its label. Cancel SHALL NOT be a text link. CnFormDialog's
Save draft SHALL render in the tertiary region as a tertiary button, with
the draft-state live region beside it. In the result phase the footer SHALL
show one secondary Close and nothing else. A dialog whose content is
read-only (no confirm) SHALL end in one secondary Close.

#### Scenario: Draft moves to the far left

- **GIVEN** CnFormDialog with drafts enabled in the board look
- **WHEN** it renders
- **THEN** Save draft is the leftmost footer button and Cancel sits directly left of the primary

#### Scenario: The result phase ends in Close

- **GIVEN** a board CnCopyDialog after `setResult({ success: true })`
- **WHEN** the footer renders
- **THEN** it holds exactly one button, Close, as a secondary

### Requirement: A destructive dialog states the consequence

In the board look CnDeleteDialog, CnMassDeleteDialog, CnFilesWidgetDeleteDialog,
CnConfirmDialog with `variant="error"` and any `Cn*` dialog whose primary has
`variant="error"` SHALL fill the primary with
`--cn-dialog-danger` (default `var(--color-error)`) and white text. The body
SHALL open with a 15px/1.6 sentence that names the item in bold (from
`nameField` or `nameFormatter`) followed by "This action cannot be undone."
when the action is irreversible; the `warningText` SHALL render under it as a
warning note (radius 8px, padding 10px 14px, 14px text, icon left), not as
the whole body. The destructive action SHALL NOT be offered inline inside a
table row.

#### Scenario: The item name is bold in the sentence

- **GIVEN** CnDeleteDialog for "Woo decision on the swimming pool tender" with a warningText in the board look
- **WHEN** it opens
- **THEN** the body reads the question with the name in a strong element, and the warning sits in a note under it

### Requirement: Type-to-confirm keeps the button off until it matches

CnDeleteDialog, CnMassDeleteDialog and CnConfirmDialog SHALL take
`confirmValue` (default empty) and `confirmLabel` for the field. When `confirmValue` is non-empty
the dialog SHALL render a labelled text field (40px, monospace value) with a
hint naming the value, and the destructive button SHALL stay disabled, with
`aria-disabled="true"` and 45% opacity, until the field's value equals
`confirmValue` exactly. Without `confirmValue` the dialog SHALL behave as
before. This requirement SHALL hold in both looks.

#### Scenario: One character short

- **GIVEN** CnDeleteDialog with `confirmValue="ticket"` and the user typed "ticke"
- **WHEN** the footer renders
- **THEN** the delete button is disabled and pressing it emits nothing

#### Scenario: An exact match enables delete

- **GIVEN** the same dialog
- **WHEN** the user types "ticket"
- **THEN** the delete button is enabled and pressing it emits `confirm`

### Requirement: REQ-DG-019 CnFormDialog reports its write

After a successful save, `CnFormDialog` SHALL show a success toast naming the
object's title field, or the schema title when the schema has none. After a
failed save it SHALL show an error toast with the server message and keep the
dialog open. The prop `feedback` SHALL default to `true`; `false` SHALL
suppress the toasts and change nothing else.

#### Scenario: Save names the object

- **GIVEN** a schema with title field `title` and a form where the user typed "Permit for Dorpsstraat 1"
- **WHEN** the save succeeds
- **THEN** a success toast reads "Saved Permit for Dorpsstraat 1"

#### Scenario: Failure stays open

- **GIVEN** a save that answers 422 with "identifier already exists"
- **WHEN** the response arrives
- **THEN** an error toast shows that message and the dialog stays open with its values

#### Scenario: Feedback off

- **GIVEN** `feedback: false`
- **WHEN** the save succeeds
- **THEN** no toast renders and the `saved` event still fires

@e2e include Create an object through CnFormDialog; assert the toast text; repeat with `feedback: false`; assert no toast.

### Requirement: REQ-DG-022 One dialog shell for every Conduction dialog

Every Conduction dialog MUST render through `CnDialog`, in the Nextcloud look and in the board look: one header, one
body and one footer, in that order. `CnDialog` MUST offer a `header` slot that replaces the header (with `titleId` as a
slot prop), a default slot for the body, an `actions` slot for buttons before the built-in ones and a `footer` slot
that replaces the whole footer. The look MUST change sizes and colours only, never the anatomy.

#### Scenario: A Nextcloud-look dialog has the shell anatomy
- GIVEN an app whose manifest sets no `look`
- WHEN it opens CnConfirmDialog with `name="Remove member"` and `kicker="Permits team"`
- THEN the dialog shows "Permits team" above a left-aligned title "Remove member", the close button on the title's line, the body, and a footer with Cancel and the primary action
- AND no centred NcDialog title is visible

@e2e exclude the anatomy is DOM order and classes on one component in both looks; asserted in tests/components/CnDialogShell.spec.js (kicker, title, close in one header row, footer last), the pixel check against the boards is task 5.2

#### Scenario: A board-look dialog has the same anatomy
- GIVEN an app with `look: "board"`
- WHEN it opens the same CnConfirmDialog
- THEN the header, body and footer are in the same order with the board sizes (20 px / 700 title, 36 px round close, 40 px footer buttons)

@e2e exclude same component, other look; asserted in tests/components/CnDialogShell.spec.js with `look="board"`, pixels in task 5.2

#### Scenario: A replaced header keeps the label
- GIVEN a dialog that fills the `header` slot
- WHEN it renders the title with the `titleId` it receives
- THEN the dialog is still labelled by that title (REQ-DG-015)

@e2e exclude a slot-prop contract; asserted in tests/components/CnDialogShell.spec.js by reading `aria-labelledby` against the slotted element's id

### Requirement: REQ-DG-023 The header: kicker, left-aligned title, close in line

The shell header MUST hold, from the start: an optional kicker, the title under it, and the close button at the top
end on the title's line. The kicker MUST render only when `kicker` (or its alias `eyebrow`) is not empty, as 13 px /
600 text in `--color-text-maxcontrast`, in the case it was written in (no uppercase transform), 4 px above the title.
The title MUST be an `h2`, left-aligned (start-aligned in a right-to-left language), 20 px / 700 in the board look and
the Nextcloud heading size in the Nextcloud look. The close button MUST be a tertiary icon button with the accessible
name "Close", vertically centred on the title's first line, and MUST be disabled while the dialog is loading. The
kicker MUST NOT be a heading and MUST NOT be part of the dialog's accessible name.

#### Scenario: The dashboard name above the title
- GIVEN CnAddWidgetModal opened from the dashboard "Managementinformatie" for the type "Live data" (board LpWidgetInstellen)
- WHEN it renders
- THEN "Managementinformatie" sits above "Set up widget: Live data" in 13 px / 600 muted text, not in capitals
- AND the close button sits at the top end on the title's line

@e2e the widget dialog shows the dashboard name above its title and the close button on the title line

#### Scenario: No kicker, no empty line
- GIVEN a dialog without `kicker` and without `eyebrow`
- WHEN it renders
- THEN no kicker element is rendered and the title starts at the header's top padding

@e2e exclude conditional rendering on one prop; asserted in tests/components/CnDialogShell.spec.js

#### Scenario: The alias still works
- GIVEN an existing caller that passes `eyebrow="Convert · PQ-2026-0417"` and no `kicker`
- WHEN the dialog renders
- THEN the text shows as the kicker

@e2e exclude a prop alias; asserted in tests/components/CnDialogShell.spec.js

### Requirement: REQ-DG-024 The body is the dialog's one scroll area

The shell MUST cap the dialog's height at the viewport height minus 32 px and MUST let only the body scroll; the header
and the footer MUST stay in view. Library content placed in the body MUST NOT set its own `max-height` with
`overflow: auto` or `scroll`, so the dialog shows no scroll area inside its scroll area. A list a board draws at a fixed
height (a picker's results, a code editor) MAY keep its own scroll area and MUST then be reachable by keyboard with a
visible focus ring.

#### Scenario: A long form scrolls once
- GIVEN CnFormDialog with 30 fields on a 900 px high viewport
- WHEN the user scrolls the body
- THEN the title and the footer buttons stay visible, and the page shows exactly one scrollbar inside the dialog

@e2e a long form dialog scrolls in its body only, title and footer stay in view

#### Scenario: A tab panel adds no second scroll area
- GIVEN launchpad's dashboard settings dialog on its General tab (board LpDashboardInstellingen)
- WHEN the panel is taller than the dialog
- THEN the dialog body scrolls and the tab panel itself has no scrollbar

@e2e exclude launchpad's dialog, covered by launchpad's migration e2e (tasks.md 3.4); in this library the rule is asserted in tests/css/dialogShellScroll.spec.js (no `overflow` on body descendants in the library's dialog styles)

### Requirement: REQ-DG-025 The footer: Cancel, then the primary action, right-aligned

The shell footer MUST be right-aligned (end-aligned in a right-to-left language) and MUST render, in this order: the
`actions` slot's tertiary buttons at the start of the footer, then Cancel as a secondary button, then the primary
action last. Cancel MUST emit `close` and MUST NOT be a text link. The primary MUST carry a verb naming what it does
("Save", "Delete dashboard", "Restore version"), never "OK". A read-only dialog (no primary) MUST end in one secondary
Close. While loading, both buttons MUST be disabled and the primary MUST show a loading icon with an accessible name.

#### Scenario: Cancel and Save
- GIVEN CnAddWidgetModal in edit mode
- WHEN the footer renders
- THEN it reads Cancel, then Save, against the end of the footer

@e2e the widget dialog footer reads Cancel then Save at its end

#### Scenario: A tertiary action goes to the start
- GIVEN CnFormDialog with drafts enabled
- WHEN the footer renders
- THEN Save draft is at the start of the footer and Cancel sits directly before the primary

@e2e exclude button order in one component; asserted in tests/components/CnDialogShell.spec.js

#### Scenario: Loading blocks both buttons
- GIVEN a dialog whose primary was pressed and `loading` is true
- WHEN the footer renders
- THEN Cancel and the primary are disabled and the primary shows a loading icon named "Loading …"

@e2e exclude a prop-driven state; asserted in tests/components/CnDialogShell.spec.js and tests/a11y/CnConfirmDialog.a11y.spec.js (named loading icon)

### Requirement: REQ-DG-026 The danger variant for destructive confirms

`CnDialog` and every dialog that renders through it MUST take `variant` (`"default"` or `"danger"`; `"error"` is read
as `"danger"`). With `danger` the primary MUST be filled with `--cn-dialog-danger` (default `var(--color-error)`) with
white text and MUST name the destructive act ("Delete dashboard", "Remove widget"); Cancel MUST
keep its secondary look and MUST receive the focus when the dialog opens, so Enter on open never destroys anything.
CnConfirmDialog, CnDeleteDialog, CnMassDeleteDialog and CnFilesWidgetDeleteDialog MUST default to `danger` where they
default to `error` today.

#### Scenario: Delete a dashboard
- GIVEN launchpad's delete dashboard confirm (board LpDashboardVerwijderen, being drawn on design-system branch design/launchpad-modals-and-drag) for "Permits team"
- WHEN it opens
- THEN the primary reads "Delete dashboard" in the danger fill, Cancel is secondary and has the focus

@e2e opening the delete dashboard confirm puts the focus on Cancel and shows Delete dashboard in the danger fill

#### Scenario: Discard changes keeps the safe act as the primary
- GIVEN an edited dashboard and the leave-without-saving confirm (board LpWijzigingenWeggooien, alias LpDiscardChanges, on design-system main)
- WHEN it opens to cancel editing
- THEN "Keep editing" is the filled primary and "Discard" is a white button outlined in the danger colour beside it
- AND when it opens on leaving edit mode, "Save" is the filled primary, "Keep editing" is secondary and "Don't save" is outlined in the danger colour
- AND the destructive act is never the primary here: the board draws it this way, and the board is canon (amended 6 Dec 2026 from "Discard changes in the danger fill")

@e2e exclude same variant as the previous scenario on another text; the text is launchpad's and is covered by launchpad's migration e2e (tasks.md 3.4)

#### Scenario: A restore is not a danger
- GIVEN the restore version confirm (board LpVersieTerugzetten, being drawn)
- WHEN it opens
- THEN the primary reads "Restore version" in the default primary fill, because the current version stays in the history

@e2e exclude a default-variant render; asserted in tests/components/CnDialogShell.spec.js, the board check is task 5.2

### Requirement: REQ-DG-027 Every library dialog adopts the shell

CnConfirmDialog and every `Cn*Dialog` and `Cn*Modal` component in the library, and every integration picker and create
dialog (`Cn*Picker`, `Cn*Create`), MUST render through `CnDialog` (directly or by wrapping another `Cn*` dialog) and
MUST NOT mount `NcDialog` or `NcModal` itself, draw its own title or close button, or hide NcDialog's or NcModal's name
with CSS. CnCommandPalette, CnFilePreview and CnWalkthrough are not dialogs with a title and a footer and are exempt.
An app dialog under `src/dialogs/` or `src/modals/` MUST follow the same rule; an exception MUST carry a reason-bearing
`@dialog-shell exclude {reason}` in the component's docblock.

#### Scenario: No library dialog mounts NcDialog itself
- GIVEN the library's `src/` tree
- WHEN the shell check scans every `Cn*Dialog`, `Cn*Modal`, `Cn*Picker` and `Cn*Create` component
- THEN none mounts `NcDialog` or `NcModal` directly, except the three named exemptions

@e2e exclude a source scan, not a browser journey; asserted in tests/build/dialogShellAdoption.spec.js

#### Scenario: An app dialog with its own header is a finding
- GIVEN an app dialog in `src/modals/` that renders `<NcModal>` with its own `h2` and hides `.modal-header__name`
- WHEN the shell check runs on the app
- THEN it reports the file, unless the file carries `@dialog-shell exclude {reason}`

@e2e exclude a gate behaviour; asserted by the gate's own fixture tests in hydra (tasks.md 6.1)

## Current Implementation Status

**All 8 dialog components exist and are implemented:**

- **CnDeleteDialog** — `src/components/CnDeleteDialog/CnDeleteDialog.vue` (171 lines). Two-phase pattern with NcNoteCard warning, `{name}` placeholder substitution, name fallback chain, `type="error"` confirm button with TrashCanOutline icon, `size="small"`.

- **CnCopyDialog** — `src/components/CnCopyDialog/CnCopyDialog.vue` (251 lines). Two-phase pattern with NcSelect pattern selector (3 options), real-time preview row, `type="primary"` confirm button with ContentCopy icon, `size="small"`.

- **CnFormDialog** — `src/components/CnFormDialog/CnFormDialog.vue` (629 lines). Schema-driven create/edit with `fieldsFromSchema()`. Supports 11 widget types (text, email, url, number, date, datetime, textarea, select, multiselect, tags, checkbox). Client-side validation (required, minLength, maxLength, pattern, minimum, maximum). Server-side validation via `setValidationErrors()`. Three-level slot overrides (`#form`, `#field-{key}`, `#before-fields`/`#after-fields`). Configurable size via `size` prop (default: `"normal"`).

- **CnAdvancedFormDialog** — `src/components/CnAdvancedFormDialog/CnAdvancedFormDialog.vue` (542 lines). Tabbed interface with Bootstrap-Vue BTabs: Properties tab (CnPropertiesTab click-to-edit table), optional Metadata tab (CnMetadataTab), Data tab (CnDataTab CodeMirror JSON editor). Bidirectional sync between properties and JSON with `isInternalUpdate` loop guard. Fixed `size="large"`. Tab-level slot overrides (`#tab-properties`, `#tab-metadata`, `#tab-data`). Action bar extension slots (`#actions-left`, `#actions-right`). Optional `#register-schema-selection` slot for multi-step flows.

- **CnMassDeleteDialog** — `src/components/CnMassDeleteDialog/CnMassDeleteDialog.vue` (239 lines). Review phase with item list, per-item remove buttons, empty state message, `type="error"` confirm button, `size="normal"`. Emits array of IDs.

- **CnMassCopyDialog** — `src/components/CnMassCopyDialog/CnMassCopyDialog.vue` (321 lines). Review phase with naming pattern selector and per-item preview. Emits `{ ids, getName }` where `getName` is a closure capturing the selected pattern. Per-item remove buttons. `size="normal"`.

- **CnMassExportDialog** — `src/components/CnMassExportDialog/CnMassExportDialog.vue` (191 lines). Format selector with configurable `formats` array, optional `description` text, `size="small"`. Emits `{ format }`.

- **CnMassImportDialog** — `src/components/CnMassImportDialog/CnMassImportDialog.vue` (492 lines). File upload with hidden input, configurable import options (NcCheckboxRadioSwitch toggles), file type help section, `#fields` slot for extra controls. Results summary table with per-sheet statistics (found/created/updated/unchanged/errors) and expandable error details. Does NOT auto-close on success (unlike other dialogs). `size="large"`. `canSubmit` prop for parent-controlled submission gating.

**Two-phase pattern — verified across all dialogs:**
- All 8 dialogs use `this.loading` + `NcLoadingIcon` + `:can-close="!loading"` + `setResult()` via ref
- Auto-close timeout is exactly 2000ms in all dialogs except CnMassImportDialog (no auto-close)
- All dialogs clean up timeouts in `beforeDestroy`

**CnIndexPage integration — verified:**
- All 8 dialog types are imported and rendered conditionally via `v-if` on visibility data properties
- 7 named `setXxxResult()` forwarding methods + `openFormDialog()` are exposed as public ref methods
- `useAdvancedFormDialog` prop switches between CnFormDialog and CnAdvancedFormDialog
- `#form-dialog`, `#delete-dialog`, `#copy-dialog` slots allow full dialog replacement
- `#form-fields` and `#field-{key}` slots pass through to CnFormDialog
- `#import-fields` slot passes through to CnMassImportDialog's `#fields` slot

## Standards & References

- **Nextcloud Vue** — Uses NcDialog for the dialog shell, NcNoteCard for result messages, NcButton for actions, NcSelect/NcTextField/NcCheckboxRadioSwitch for form widgets
- **Bootstrap-Vue** — CnAdvancedFormDialog uses BTabs/BTab for its tabbed interface (styled to match Nextcloud)
- **Vue 2 Options API** — All dialog components use Options API with `$set`/`$delete` for reactive property management
- **Two-phase pattern** — Custom pattern specific to this library; consistent UX convention across all Cn dialogs
- **WCAG AA** — Dialog focus management inherited from NcDialog; form validation shows inline error messages; remove buttons have aria-labels
- **Schema-driven forms** — CnFormDialog and CnAdvancedFormDialog generate fields from JSON Schema via `fieldsFromSchema()` utility (see schema-utilities spec)
- **CSS prefix** — All CSS classes use `cn-` prefix (e.g., `cn-delete__confirm`, `cn-form-dialog__field`, `cn-mass-import__results`)
- **Theming** — All styles use Nextcloud CSS variables only (`--color-border`, `--color-primary-element`, `--color-error`, etc.)

## Cross-References

- **index-page** spec — CnIndexPage dialog integration, slot pass-through, `setXxxResult` methods
- **schema-utilities** spec — `fieldsFromSchema()` function, `resolveWidget()` mapping, field definition structure
