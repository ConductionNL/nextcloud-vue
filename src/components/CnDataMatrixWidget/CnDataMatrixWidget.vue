<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<div class="cn-data-matrix-widget" data-testid="cn-data-matrix-widget">
		<fieldset v-if="columnsPicker && allColumns.length > 0"
			class="cn-data-matrix-widget__picker"
			data-testid="cn-data-matrix-widget-picker">
			<legend class="cn-data-matrix-widget__picker-legend">
				{{ pickerLabel }}
			</legend>
			<label v-for="col in allColumns"
				:key="col.key"
				class="cn-data-matrix-widget__picker-option">
				<input type="checkbox"
					:value="col.key"
					:checked="isShown(col.key)"
					:data-testid="`cn-data-matrix-widget-pick-${col.key}`"
					@change="toggleColumn(col.key, $event.target.checked)">
				{{ col.label }}
			</label>
		</fieldset>
		<CnDataMatrix :title="tr(content.title || '')"
			:groupKey="hasGroups ? 'group' : ''"
			:rowHeader="tr(content.rowHeader || '')"
			:rows="matrixRows"
			:columns="shownColumns"
			:readOnly="readOnly"
			rowReadOnlyKey="__readOnly"
			:emptyLabel="emptyLabel"
			@cellEdit="onCellEdit">
			<template v-if="rowActions.length > 0" #row-actions="{ row }">
				<NcActions v-if="actionsFor(row.id).length > 0"
					:aria-label="actionsLabel(row.label)"
					class="cn-data-matrix-widget__actions"
					:data-testid="`cn-data-matrix-widget-row-actions-${row.id}`">
					<NcActionButton v-for="item in actionsFor(row.id)"
						:key="item.id"
						:data-testid="`cn-data-matrix-widget-row-action-${item.id}`"
						@click="run(item, { row })">
						{{ item.label }}
					</NcActionButton>
				</NcActions>
			</template>
			<template v-if="columnActions.length > 0" #column-actions="{ column }">
				<NcActions :aria-label="actionsLabel(column.label)"
					class="cn-data-matrix-widget__actions"
					:data-testid="`cn-data-matrix-widget-column-actions-${column.key}`">
					<NcActionButton v-for="item in columnActions"
						:key="item.id"
						:data-testid="`cn-data-matrix-widget-column-action-${item.id}`"
						@click="run(item, { column })">
						{{ item.label }}
					</NcActionButton>
				</NcActions>
			</template>
		</CnDataMatrix>
		<NcNoteCard v-if="notice" type="error" data-testid="cn-data-matrix-widget-notice">
			{{ notice }}
		</NcNoteCard>
	</div>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { NcActionButton, NcActions, NcNoteCard } from '@nextcloud/vue'
import CnDataMatrix from '../CnDataMatrix/CnDataMatrix.vue'
import { dispatchAction } from '../../utils/actionsDispatcher.js'
import { prefixUrl } from '../../utils/headers.js'
import { objectUrlOf, patchObject, writeFields } from '../../utils/objectWrite.js'
import { readPath } from '../../utils/readPath.js'
import { ruleHolds } from '../../utils/rowClassRules.js'
import { serverErrorMessage } from '../../utils/serverErrorMessage.js'

/**
 * The address key of a row or column with its cell.
 *
 * @param {string} rowId The row id.
 * @param {string} colKey The column key.
 * @return {string} The key.
 */
function cellKey(rowId, colKey) {
	return `${rowId}\u0000${colKey}`
}

/**
 * CnDataMatrixWidget — the `data-matrix` widget: a `CnDataMatrix` whose rows,
 * columns and cells come from the manifest, so a gradebook or a compliance
 * matrix is config.
 *
 * - `rows` — static rows `[{ id, label }]`, or `rowSource` `{ register, schema, filter?, idField?, labelField? }`.
 * - `columns` — static columns `[{ key, label, type? }]`, or `columnSource` `{ register, schema, filter?, keyField?, labelField? }`; every column takes `cellType` (`number`, `string` or `tristate`) unless it names its own.
 * - `cells` — `{ register, schema, filter?, rowField, columnField, valueField }`: one record per cell.
 *   Or `{ embedded: { field, columnField, valueField } }` with a `rowSource`: each row record holds its cells as an array under `field`.
 *
 * - `source` — `{ url, params? }`: the app's own endpoint, read once, that returns
 *   `{ rows: [{ id, label, group? }], columns: [{ key, label }], cells: { <rowId>: { <columnKey>: value } } }`.
 *   A row with a `group` shows under that heading. The params take the same
 *   `@objectId`, `@object.<path>` and `@workspace.<key>` tokens as a filter; a page picker
 *   (`CnWorkspaceFilterWidget`) that changes a `@workspace` value reads the source again, and a
 *   picker without a choice leaves its parameter out. With `readOnly` nothing is written.
 *
 * Editing a cell saves at once: the cell's record is PATCHed, a missing one is
 * created, or with `save` (`{ url, method?, payload? }`, tokens `{value}`,
 * `{object.row}`, `{object.column}`, `{object.cell.<path>}`) the app's own
 * endpoint is called. A refused save puts the cell back and shows the server's
 * words. `columnsPicker: true` lets the reader choose the columns; the choice
 * is kept in the address (`?columns=a,b`).
 *
 * `rowActions` and `columnActions` (`[{ id, label, action }]`) open a menu
 * beside each row or column label; the action is dispatched through the
 * page's dispatcher, else the shared one, with the row or column in context.
 * A row action takes `when` (a condition or list of conditions on the row
 * record, `{ field, op?, value }`) and is offered only on rows where it holds.
 *
 * `rowColumns` (`[{ field, label }]`) add read-only columns after the cell
 * columns that show a plain field of the row record, and `readOnlyWhen` (a
 * condition or list of conditions on the row record) makes a row's cells read only.
 *
 * Filters take `@objectId` and `@object.<path>` tokens from the page record.
 *
 * @spec openspec/changes/data-matrix-page-widget/specs/data-matrix-page-widget/spec.md
 */
export default {
	name: 'CnDataMatrixWidget',

	components: { CnDataMatrix, NcActionButton, NcActions, NcNoteCard },

	inject: {
		cnTranslate: { default: () => (key) => key },
		/** The page's action dispatcher (CnPageRenderer), so `open-form` and `open-modal` open their dialogs. */
		cnDispatchAction: { default: null },
		/** The page's workspace values (pickers and filter rows), for `@workspace.<key>` tokens. */
		cnWorkspaceContext: { default: null },
	},

	props: {
		/**
		 * The widget configuration: `rows` / `rowSource`, `columns` / `columnSource`,
		 * `cellType`, `cells`, `save`, `columnsPicker`, `title`, `rowHeader`,
		 * `readOnly`, `readOnlyWhen`, `rowColumns`, `emptyText`, `source` (`{ url, params? }`, an endpoint
		 * returning rows with an optional `group`, columns and cells), `rowActions` and `columnActions`
		 * (`[{ id, label, action }]`, dispatched with the row or column).
		 *
		 * @type {object}
		 */
		content: {
			type: Object,
			default: () => ({}),
		},

		/** The current detail-page object, for `@object.<path>` tokens. */
		objectData: {
			type: Object,
			default: null,
		},

		/** The current object id, for `@objectId` tokens. */
		objectId: {
			type: [String, Number],
			default: '',
		},
	},

	emits: ['saved'],

	data() {
		return {
			sourcedRows: [],
			sourcedColumns: [],
			/** The cell values an endpoint `source` returned, by row id then column key. */
			endpointCells: {},
			/** The cell records by cell key. */
			cellRecords: {},
			/** The row records of `rowSource`, by row id, for `cells.embedded`. */
			rowRecords: {},
			/** Values written but not yet confirmed, by cell key. */
			pending: {},
			/** The picked columns when there is no router. */
			localPick: null,
			notice: '',
		}
	},

	computed: {
		/**
		 * The page's workspace values, whether injected as a ref or a plain object.
		 *
		 * @return {object}
		 */
		workspaceValues() {
			const raw = this.cnWorkspaceContext
			const value = raw && typeof raw === 'object' && 'value' in raw ? raw.value : raw
			return value && typeof value === 'object' ? value : {}
		},

		readOnly() {
			return this.content.readOnly === true
		},

		columnsPicker() {
			return this.content.columnsPicker === true
		},

		hasGroups() {
			return this.rows.some((row) => row.group)
		},

		emptyLabel() {
			return this.tr(this.content.emptyText || 'Nothing listed yet')
		},

		pickerLabel() {
			return t('nextcloud-vue', 'Columns')
		},

		rowActions() {
			return this.actionList(this.content.rowActions)
		},

		columnActions() {
			return this.actionList(this.content.columnActions)
		},

		cells() {
			return this.content.cells && typeof this.content.cells === 'object' ? this.content.cells : null
		},

		/** The `cells.embedded` config (`{ field, columnField, valueField }`), or null. */
		embedded() {
			const embedded = this.cells && this.cells.embedded
			return embedded && typeof embedded === 'object' && embedded.field && embedded.columnField && embedded.valueField ? embedded : null
		},

		rows() {
			const configured = (Array.isArray(this.content.rows) ? this.content.rows : [])
				.filter((row) => row && row.id !== undefined)
				.map((row) => ({ id: String(row.id), label: this.tr(row.label || String(row.id)) }))
			return [...configured, ...this.sourcedRows]
		},

		allColumns() {
			const cellType = this.content.cellType || 'string'
			const configured = (Array.isArray(this.content.columns) ? this.content.columns : [])
				.filter((col) => col && col.key !== undefined)
				.map((col) => ({ ...col, key: String(col.key), label: this.tr(col.label || String(col.key)), type: col.type || cellType }))
			return [...configured, ...this.sourcedColumns.map((col) => ({ ...col, type: cellType }))]
		},

		/** The picked column keys, or null for all of them. */
		picked() {
			if (!this.columnsPicker) {
				return null
			}
			const query = this.$route && this.$route.query ? this.$route.query.columns : undefined
			if (typeof query === 'string') {
				return query === '' ? [] : query.split(',')
			}
			return this.localPick
		},

		/** The read-only columns that show a field of the row record, after the cell columns. */
		rowColumnList() {
			return (Array.isArray(this.content.rowColumns) ? this.content.rowColumns : [])
				.filter((col) => col && typeof col.field === 'string' && col.field !== '')
				.map((col) => ({ key: `__row:${col.field}`, field: col.field, label: this.tr(col.label || col.field), type: 'string', readOnly: true, aggregate: 'none' }))
		},

		shownColumns() {
			const cellColumns = this.picked === null ? this.allColumns : this.allColumns.filter((col) => this.picked.includes(col.key))
			return [...cellColumns, ...this.rowColumnList]
		},

		matrixRows() {
			return this.rows.map((row) => {
				const out = { id: row.id, label: row.label, group: row.group, __readOnly: this.rowIsReadOnly(row.id) }
				for (const col of this.allColumns) {
					out[col.key] = this.valueOf(row.id, col.key)
				}
				for (const col of this.rowColumnList) {
					out[col.key] = readPath(this.recordOf(row.id), col.field)
				}
				return out
			})
		},
	},

	watch: {
		objectData() {
			this.load()
		},

		workspaceValues: {
			deep: true,
			handler(next, previous) {
				if (JSON.stringify(next) !== JSON.stringify(previous)) {
					this.load()
				}
			},
		},
	},

	created() {
		this.load()
	},

	methods: {
		tr(text) {
			if (typeof text !== 'string' || text === '') {
				return ''
			}
			return typeof this.cnTranslate === 'function' ? this.cnTranslate(text) : text
		},

		/**
		 * A filter with its page tokens resolved, or null while one is unresolved.
		 *
		 * @param {object} filter The filter.
		 * @return {object|null}
		 */
		resolveFilter(filter) {
			const object = this.objectData || {}
			const params = {}
			for (const [key, raw] of Object.entries(filter || {})) {
				let value = raw
				if (raw === '@objectId') {
					value = this.objectId || object.id
				} else if (typeof raw === 'string' && raw.startsWith('@object.')) {
					value = readPath(object, raw.slice('@object.'.length))
				} else if (typeof raw === 'string' && raw.startsWith('@workspace.')) {
					// A picker with no choice narrows nothing: leave the parameter out.
					const chosen = readPath(this.workspaceValues, raw.slice('@workspace.'.length))
					if (chosen === undefined || chosen === null || chosen === '') {
						continue
					}
					value = Array.isArray(chosen) ? chosen.join(',') : chosen
				}
				if (value === undefined || value === null || value === '') {
					return null
				}
				params[key] = value
			}
			return params
		},

		/**
		 * List the records a source names.
		 *
		 * @param {object} source `{ register, schema, filter? }`.
		 * @return {Promise<Array<object>>}
		 */
		async list(source) {
			if (!source || !source.register || !source.schema) {
				return []
			}
			const params = this.resolveFilter(source.filter)
			if (params === null) {
				return []
			}
			const { default: axios } = await import('@nextcloud/axios')
			const url = `/apps/openregister/api/objects/${encodeURIComponent(source.register)}/${encodeURIComponent(source.schema)}`
			const { data } = await axios.get(prefixUrl(url), { params: { _limit: 1000, ...params } })
			return Array.isArray(data && data.results) ? data.results : []
		},

		/**
		 * Read rows, columns and cells.
		 *
		 * @return {Promise<void>}
		 * @spec openspec/changes/data-matrix-page-widget/specs/data-matrix-page-widget/spec.md#requirement-a-matrix-widget-reads-and-saves-its-cells
		 */
		async load() {
			try {
				await this.loadEndpoint()
				const rowSource = this.content.rowSource
				const columnSource = this.content.columnSource
				const [rows, columns, cells] = await Promise.all([
					this.list(rowSource),
					this.list(columnSource),
					this.list(this.cells),
				])
				if (rowSource) {
					const byRow = {}
					for (const record of rows) {
						byRow[String(readPath(record, rowSource.idField || 'id'))] = record
					}
					this.rowRecords = byRow
					this.sourcedRows = rows.map((record) => ({
						id: String(readPath(record, rowSource.idField || 'id')),
						label: String(readPath(record, rowSource.labelField || 'name') ?? readPath(record, rowSource.idField || 'id')),
					}))
				}
				if (this.embedded && !columnSource && !(Array.isArray(this.content.columns) && this.content.columns.length > 0)) {
					const seen = new Set()
					for (const record of rows) {
						for (const entry of Array.isArray(record[this.embedded.field]) ? record[this.embedded.field] : []) {
							if (entry && entry[this.embedded.columnField] !== undefined && entry[this.embedded.columnField] !== null) {
								seen.add(String(entry[this.embedded.columnField]))
							}
						}
					}
					this.sourcedColumns = [...seen].map((key) => ({ key, label: key }))
				}
				if (columnSource) {
					this.sourcedColumns = columns.map((record) => ({
						key: String(readPath(record, columnSource.keyField || 'id')),
						label: String(readPath(record, columnSource.labelField || 'name') ?? readPath(record, columnSource.keyField || 'id')),
					}))
				}
				const byCell = {}
				for (const record of cells) {
					const rowId = readPath(record, this.cells.rowField)
					const colKey = readPath(record, this.cells.columnField)
					if (rowId === undefined || rowId === null || colKey === undefined || colKey === null) {
						continue
					}
					const key = cellKey(String(rowId), String(colKey))
					if (!Object.hasOwn(byCell, key)) {
						byCell[key] = record
					}
				}
				this.cellRecords = byCell
			} catch (e) {
				this.notice = serverErrorMessage(e)
			}
		},

		/**
		 * Read rows, columns and cells from the `source` endpoint, when one is declared.
		 *
		 * @return {Promise<void>}
		 */
		async loadEndpoint() {
			const source = this.content.source
			if (!source || typeof source.url !== 'string' || source.url === '') {
				return
			}
			const params = this.resolveFilter(source.params)
			if (params === null) {
				return
			}
			const { default: axios } = await import('@nextcloud/axios')
			const { data } = await axios.get(prefixUrl(source.url), { params })
			const body = data && typeof data === 'object' ? data : {}
			this.sourcedRows = (Array.isArray(body.rows) ? body.rows : [])
				.filter((row) => row && row.id !== undefined)
				.map((row) => ({ id: String(row.id), label: String(row.label ?? row.id), group: row.group ? String(row.group) : '' }))
			this.sourcedColumns = (Array.isArray(body.columns) ? body.columns : [])
				.filter((col) => col && col.key !== undefined)
				.map((col) => ({ key: String(col.key), label: String(col.label ?? col.key) }))
			this.endpointCells = body.cells && typeof body.cells === 'object' ? body.cells : {}
		},

		/**
		 * The value a cell shows: what is being written, else its record's value.
		 *
		 * @param {string} rowId The row id.
		 * @param {string} colKey The column key.
		 * @return {unknown}
		 */
		valueOf(rowId, colKey) {
			const key = cellKey(rowId, colKey)
			if (Object.hasOwn(this.pending, key)) {
				return this.pending[key]
			}
			if (this.embedded) {
				const entry = this.embeddedEntry(rowId, colKey)
				return entry ? entry[this.embedded.valueField] : '\u2013'
			}
			const record = this.cellRecords[key]
			if (record && this.cells) {
				return readPath(record, this.cells.valueField)
			}
			const row = this.endpointCells[rowId]
			return row && typeof row === 'object' ? row[colKey] : undefined
		},

		/**
		 * The entry of a row record's embedded array that belongs to a column.
		 *
		 * @param {string} rowId The row id.
		 * @param {string} colKey The column key.
		 * @return {object|undefined}
		 */
		embeddedEntry(rowId, colKey) {
			const record = this.rowRecords[rowId]
			const list = record && Array.isArray(record[this.embedded.field]) ? record[this.embedded.field] : []
			return list.find((entry) => entry && String(entry[this.embedded.columnField]) === String(colKey))
		},

		/**
		 * Save one field of an embedded cell: the row record is PATCHed with its
		 * array, the edited entry changed (or added) and the others kept. A
		 * refused save puts the entry back and shows the server's words.
		 *
		 * @param {string} rowId The row id.
		 * @param {string} colKey The column key.
		 * @param {string} field The entry field to write (the value field or another, such as a comment).
		 * @param {unknown} value The new value.
		 * @return {Promise<void>}
		 * @spec openspec/changes/data-matrix-embedded-cells/specs/data-matrix-embedded-cells/spec.md#requirement-a-matrix-cell-can-live-inside-its-row-record
		 */
		async saveEmbeddedField(rowId, colKey, field, value) {
			const embedded = this.embedded
			const rowSource = this.content.rowSource
			const record = this.rowRecords[String(rowId)]
			if (this.readOnly || this.rowIsReadOnly(rowId) || !embedded || !rowSource || !record || record.id === undefined) {
				return
			}
			const key = cellKey(String(rowId), String(colKey))
			const list = Array.isArray(record[embedded.field]) ? record[embedded.field] : []
			const index = list.findIndex((entry) => entry && String(entry[embedded.columnField]) === String(colKey))
			const next = index >= 0
				? list.map((entry, at) => (at === index ? { ...entry, [field]: value } : entry))
				: [...list, { [embedded.columnField]: String(colKey), [field]: value }]
			this.notice = ''
			if (field === embedded.valueField) {
				this.pending = { ...this.pending, [key]: value }
			}
			try {
				await patchObject(objectUrlOf(rowSource.register, rowSource.schema, record.id), { [embedded.field]: next })
				this.rowRecords = { ...this.rowRecords, [String(rowId)]: { ...record, [embedded.field]: next } }
				this.$emit('saved', { rowId: String(rowId), colKey: String(colKey), value })
			} catch (e) {
				this.notice = serverErrorMessage(e)
			} finally {
				const rest = { ...this.pending }
				delete rest[key]
				this.pending = rest
			}
		},

		/**
		 * The record a row's conditions and row columns read: its source record, else an empty one.
		 *
		 * @param {string} rowId The row id.
		 * @return {object}
		 */
		recordOf(rowId) {
			return this.rowRecords[String(rowId)] || {}
		},

		/**
		 * Whether `readOnlyWhen` holds on a row, so its cells cannot be edited.
		 *
		 * @param {string} rowId The row id.
		 * @return {boolean}
		 * @spec openspec/changes/data-matrix-row-columns/specs/data-matrix-row-columns/spec.md#requirement-a-matrix-row-can-be-read-only
		 */
		rowIsReadOnly(rowId) {
			const when = this.content.readOnlyWhen
			return Boolean(when) && ruleHolds(when, this.recordOf(rowId))
		},

		/**
		 * The row actions whose `when` condition holds on a row.
		 *
		 * @param {string} rowId The row id.
		 * @return {Array<object>}
		 * @spec openspec/changes/data-matrix-row-columns/specs/data-matrix-row-columns/spec.md#requirement-a-matrix-row-action-is-offered-by-a-condition
		 */
		actionsFor(rowId) {
			const record = this.recordOf(rowId)
			return this.rowActions.filter((item) => !item.when || ruleHolds(item.when, record))
		},

		/**
		 * The declared actions that can run, labels translated.
		 *
		 * @param {Array<object>} list The declared actions.
		 * @return {Array<object>}
		 */
		actionList(list) {
			return (Array.isArray(list) ? list : [])
				.filter((item) => item && item.action && typeof item.action === 'object')
				.map((item, index) => ({ ...item, id: String(item.id || index), label: this.tr(item.label || String(item.id || index)) }))
		},

		actionsLabel(name) {
			return t('nextcloud-vue', 'Actions for {name}', { name: String(name) })
		},

		/**
		 * Dispatch a row or column action with that row or column in context.
		 *
		 * @param {object} item The declared action.
		 * @param {object} context `{ row }` or `{ column }`.
		 * @return {unknown}
		 * @spec openspec/changes/data-matrix-page-widget/specs/data-matrix-page-widget/spec.md#requirement-row-and-column-actions-dispatch-through-the-shared-dispatcher
		 */
		run(item, context) {
			if (typeof this.cnDispatchAction === 'function') {
				return this.cnDispatchAction(item.action, context)
			}
			return dispatchAction(item.action, { router: this.$router || null, ...context })
		},

		isShown(colKey) {
			return this.picked === null || this.picked.includes(colKey)
		},

		/**
		 * Show or hide one column and keep the choice in the address.
		 *
		 * @param {string} colKey The column key.
		 * @param {boolean} shown Whether it shows.
		 * @return {void}
		 * @spec openspec/changes/data-matrix-page-widget/specs/data-matrix-page-widget/spec.md#requirement-a-reader-can-choose-the-columns
		 */
		toggleColumn(colKey, shown) {
			const current = this.picked === null ? this.allColumns.map((col) => col.key) : [...this.picked]
			const next = shown
				? this.allColumns.map((col) => col.key).filter((key) => key === colKey || current.includes(key))
				: current.filter((key) => key !== colKey)
			this.localPick = next
			if (this.$router && this.$route) {
				const query = { ...this.$route.query, columns: next.join(',') }
				const pushed = this.$router.replace({ query })
				if (pushed && typeof pushed.catch === 'function') {
					pushed.catch(() => {})
				}
			}
		},

		/**
		 * Save an edited cell; a refused save puts the cell back.
		 *
		 * @param {{rowId: string, colKey: string, value: unknown}} edit The edit.
		 * @return {Promise<void>}
		 * @spec openspec/changes/data-matrix-page-widget/specs/data-matrix-page-widget/spec.md#requirement-a-matrix-widget-reads-and-saves-its-cells
		 */
		async onCellEdit({ rowId, colKey, value }) {
			const cells = this.cells
			if (this.embedded) {
				return this.saveEmbeddedField(rowId, colKey, this.embedded.valueField, value)
			}
			if (this.readOnly || this.rowIsReadOnly(rowId) || !cells || !cells.valueField) {
				return
			}
			const key = cellKey(String(rowId), String(colKey))
			const record = this.cellRecords[key]
			this.notice = ''
			this.pending = { ...this.pending, [key]: value }
			try {
				let saved
				if (this.content.save && this.content.save.url) {
					saved = await writeFields('', { [cells.valueField]: value }, {
						save: this.content.save,
						object: { row: String(rowId), column: String(colKey), cell: record || null },
					})
				} else if (record && record.id !== undefined) {
					saved = await patchObject(objectUrlOf(cells.register, cells.schema, record.id), { [cells.valueField]: value })
				} else {
					const { default: axios } = await import('@nextcloud/axios')
					const url = `/apps/openregister/api/objects/${encodeURIComponent(cells.register)}/${encodeURIComponent(cells.schema)}`
					const { data } = await axios.post(prefixUrl(url), {
						...(this.resolveFilter(cells.filter) || {}),
						[cells.rowField]: String(rowId),
						[cells.columnField]: String(colKey),
						[cells.valueField]: value,
					})
					saved = data
				}
				const stored = saved && typeof saved === 'object' && Object.keys(saved).length > 0
					? saved
					: { ...(record || {}), [cells.rowField]: String(rowId), [cells.columnField]: String(colKey), [cells.valueField]: value }
				this.cellRecords = { ...this.cellRecords, [key]: { ...(record || {}), ...stored, [cells.valueField]: value } }
				/**
				 * @event saved Emitted after a cell is saved.
				 * @type {{rowId: string, colKey: string, value: unknown}}
				 */
				this.$emit('saved', { rowId: String(rowId), colKey: String(colKey), value })
			} catch (e) {
				this.notice = serverErrorMessage(e)
			} finally {
				const rest = { ...this.pending }
				delete rest[key]
				this.pending = rest
			}
		},
	},
}
</script>

<style scoped>
.cn-data-matrix-widget__picker {
	display: flex;
	flex-wrap: wrap;
	gap: 4px 16px;
	margin: 0 0 8px;
	padding: 0;
	border: 0;
}

.cn-data-matrix-widget__picker-legend {
	font-weight: bold;
	margin-bottom: 4px;
}

.cn-data-matrix-widget__actions {
	display: inline-flex;
	vertical-align: middle;
}

.cn-data-matrix-widget__picker-option {
	display: inline-flex;
	align-items: center;
	gap: 4px;
}
</style>
