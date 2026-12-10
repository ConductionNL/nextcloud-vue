<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<div class="cn-object-list-form">
		<!-- Data source. -->
		<h4 class="cn-object-list-form__section">
			{{ t('nextcloud-vue', 'Data source') }}
		</h4>

		<div class="cn-object-list-form__row2">
			<CnRegisterSchemaSelect
				:register="source.register"
				:schema="source.schema"
				@update:register="updateSource('register', $event)"
				@update:schema="updateSource('schema', $event)" />
		</div>

		<div class="cn-object-list-form__row2">
			<CnFieldPicker
				:value="sort.field"
				:label="t('nextcloud-vue', 'Sort by')"
				:options="availableFields"
				:placeholder="t('nextcloud-vue', 'Property name')"
				@update="updateSort('field', $event)" />
			<NcSelect
				:modelValue="sort.dir"
				:options="dirOptions"
				:inputLabel="t('nextcloud-vue', 'Direction')"
				:clearable="false"
				@update:modelValue="updateSort('dir', $event)" />
			<NcTextField
				class="cn-object-list-form__limit"
				:modelValue="String(limit)"
				type="number"
				:label="t('nextcloud-vue', 'Max rows')"
				@update:modelValue="updateLimit($event)" />
		</div>

		<!-- Filters with operators. -->
		<CnFilterRowsEditor :value="filterRows" :fields="availableFields" @input="onFilterRows" />

		<CnPeriodFieldSelect
			:register="source.register"
			:schema="source.schema"
			:value="periodField"
			@update="updatePeriodField" />

		<!-- Columns. -->
		<h4 class="cn-object-list-form__section">
			{{ t('nextcloud-vue', 'Columns') }}
		</h4>
		<div
			v-for="(col, i) in columns"
			:key="i"
			class="cn-object-list-form__row2 cn-object-list-form__col-row">
			<CnFieldPicker
				:value="col.key"
				:label="t('nextcloud-vue', 'Property')"
				:options="availableFields"
				:placeholder="t('nextcloud-vue', 'Select a property')"
				@update="updateColumn(i, 'key', $event)" />
			<NcTextField
				:modelValue="headerText(col.label)"
				:label="t('nextcloud-vue', 'Header')"
				:placeholder="t('nextcloud-vue', 'Same as the property')"
				class="cn-object-list-form__col-row__header"
				@update:modelValue="updateColumn(i, 'label', $event)" />
			<NcButton
				variant="tertiary"
				:aria-label="t('nextcloud-vue', 'Remove column')"
				@click="removeColumn(i)">
				<template #icon>
					<Close :size="18" />
				</template>
			</NcButton>
		</div>
		<NcButton variant="tertiary" @click="addColumn">
			<template #icon>
				<Plus :size="18" />
			</template>
			{{ t('nextcloud-vue', 'Add column') }}
		</NcButton>
	</div>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { NcButton, NcSelect, NcTextField } from '@nextcloud/vue'
import Close from 'vue-material-design-icons/Close.vue'
import Plus from 'vue-material-design-icons/Plus.vue'
import CnFieldPicker from '../CnFieldPicker/CnFieldPicker.vue'
import CnFilterRowsEditor from '../CnFilterRowsEditor/CnFilterRowsEditor.vue'
import CnPeriodFieldSelect from '../CnPeriodFieldSelect/CnPeriodFieldSelect.vue'
import CnRegisterSchemaSelect from '../CnRegisterSchemaSelect/CnRegisterSchemaSelect.vue'
import { fetchSchemaProperties } from '../../utils/fetchSchemaProperties.js'
import { isPrototypeKey } from '../../utils/prototypeKeys.js'
import { resolveWidgetText } from '../../utils/widgetText.js'
import { filterToRows, rowsToFilter } from '../CnFilterRowsEditor/filterRows.js'

const DEFAULT_CONTENT = Object.freeze({
	register: '',
	schema: '',
	filter: {},
	sort: { field: '', dir: 'asc' },
	limit: 5,
	columns: [],
})

/**
 * CnObjectListWidgetForm — the config sub-form for an `object-list` widget.
 *
 * Edits the OpenRegister data source (register / schema), the sort field +
 * direction, the row limit, the operator-aware equality/range filters, and the
 * displayed columns. Emits `update:content` with the assembled blob on every
 * change; `validate()` requires a register + schema. Used by both
 * `CnAddWidgetModal` and the cog `CnWidgetStyleEditorModal`.
 */
export default {
	name: 'CnObjectListWidgetForm',

	components: { NcTextField, NcSelect, NcButton, Plus, Close, CnFilterRowsEditor, CnFieldPicker, CnRegisterSchemaSelect, CnPeriodFieldSelect },

	props: {
		/**
		 * The placement being edited (pre-fills from `editingWidget.content`),
		 * or `null` in create mode.
		 *
		 * @type {{content: object}|null}
		 */
		editingWidget: {
			type: Object,
			default: null,
		},

		/**
		 * Initial content values when not editing (registry defaults).
		 *
		 * @type {object}
		 */
		value: {
			type: Object,
			default: () => ({ ...DEFAULT_CONTENT }),
		},
	},

	emits: [
		/**
		 * Emitted with the assembled content blob on every field change.
		 *
		 * @event update:content
		 * @type {object}
		 */
		'update:content',
	],

	data() {
		const initial = this.editingWidget?.content || this.value || {}
		return {
			source: {
				register: initial.register ?? '',
				schema: initial.schema ?? '',
			},

			sort: {
				field: initial.sort?.field ?? '',
				dir: initial.sort?.dir ?? 'asc',
			},

			limit: Number.isFinite(initial.limit) ? initial.limit : 5,
			columns: Array.isArray(initial.columns) && initial.columns.length
				? initial.columns.map((c) => (typeof c === 'string' ? { key: c, label: c } : { key: c.key, label: c.label || c.key }))
				: [{ key: '', label: '' }],

			filterRows: filterToRows(initial.filter || {}),
			periodField: typeof initial.periodField === 'string' ? initial.periodField : '',
			availableFields: [],
		}
	},

	computed: {
		/** Sort-direction options. */
		dirOptions() {
			return ['asc', 'desc']
		},

		/** The assembled content blob from the current field values. */
		assembledContent() {
			return {
				register: this.source.register,
				schema: this.source.schema,
				filter: rowsToFilter(this.filterRows),
				sort: { field: this.sort.field, dir: this.sort.dir },
				limit: this.limit,
				columns: this.columns.filter((c) => c.key && c.key.trim() !== ''),
				// The date field the host dashboard's period applies to; written only when set.
				...(this.periodField ? { periodField: this.periodField } : {}),
			}
		},
	},

	watch: {
		'source.register': 'loadFields',
		'source.schema': 'loadFields',
	},

	mounted() {
		this.loadFields()
	},

	methods: {
		t,

		/** Resolve the schema's field names for the dropdowns. */
		async loadFields() {
			this.availableFields = await fetchSchemaProperties(this.source.register, this.source.schema)
		},

		/**
		 * Set a source sub-field and emit.
		 *
		 * @param {'register'|'schema'} field The `source` sub-key to write.
		 * @param {string} value The chosen register or schema slug.
		 * @return {void}
		 */
		updateSource(field, value) {
			this.source[field] = value
			this.emitChange()
		},

		/**
		 * Set a sort sub-field and emit.
		 *
		 * @param {'field'|'dir'} field The `sort` sub-key to write.
		 * @param {string} value The property to sort on, or a `dirOptions` value.
		 * @return {void}
		 */
		updateSort(field, value) {
			this.sort[field] = value
			this.emitChange()
		},

		/**
		 * Set the limit and emit.
		 *
		 * @param {string|number} value The maximum row count from the number input;
		 *   non-numeric or zero input falls back to the default of 5.
		 * @return {void}
		 */
		updateLimit(value) {
			this.limit = Number(value) || 5
			this.emitChange()
		},

		/**
		 * Receive updated filter rows from the shared editor.
		 *
		 * @param {Array<{key: string, op: string, value: string}>} rows The editor's
		 *   full row list, serialised by `rowsToFilter()` when the content blob is
		 *   assembled.
		 * @return {void}
		 */
		onFilterRows(rows) {
			this.filterRows = rows
			this.emitChange()
		},

		/**
		 * Set the date field the host dashboard's period applies to.
		 *
		 * @param {string} field The date field, '' for none.
		 * @return {void}
		 */
		updatePeriodField(field) {
			this.periodField = field
			this.emitChange()
		},

		/** Add a blank column. */
		addColumn() {
			this.columns.push({ key: '', label: '' })
		},

		/**
		 * Remove a column by index.
		 *
		 * @param {number} i Zero-based index into `columns`.
		 * @return {void}
		 */
		removeColumn(i) {
			this.columns.splice(i, 1)
			this.emitChange()
		},

		/**
		 * A column header as the field shows it; a language map shows its primary text.
		 *
		 * @param {string|object} label The header, a plain string or a language map.
		 * @return {string}
		 */
		headerText(label) {
			return resolveWidgetText(label, '', '')
		},

		/**
		 * Turn a property key into a human-readable header, e.g.
		 * `expectedCloseDate` / `expected_close_date` → `Expected Close Date`.
		 *
		 * @param {string} key the property key.
		 * @return {string} the title-cased label.
		 */
		humanizeKey(key) {
			if (!key) {
				return ''
			}
			return String(key)
				.replace(/[_-]+/g, ' ')
				.replace(/([a-z0-9])([A-Z])/g, '$1 $2')
				.replace(/\s+/g, ' ')
				.trim()
				.replace(/\b\w/g, (c) => c.toUpperCase())
		},

		/**
		 * Update one cell of a column and emit. When the property (`key`)
		 * changes, auto-fill the header from the property name — but only while
		 * the header is still empty or untouched (i.e. it matches the previous
		 * key's auto-derived title), so a manually edited header is preserved.
		 *
		 * @param {number} i Zero-based index into `columns`.
		 * @param {'key'|'label'} cell Which cell of the column to write.
		 * @param {string} value The property name, or the header text.
		 * @return {void}
		 */
		updateColumn(i, cell, value) {
			if (isPrototypeKey(cell)) {
				return
			}
			const col = this.columns[i]
			if (cell === 'key') {
				// Auto-fill the header label from the property key when the user
				// hasn't set a custom one (blank, or still the previous auto value).
				const prevAuto = this.humanizeKey(col.key)
				if (!col.label || (typeof col.label === 'string' && (col.label.trim() === '' || col.label === prevAuto))) {
					// Vue 3: reactive objects accept direct assignment (no $set).
					col.label = this.humanizeKey(value)
				}
			}
			this.columns[i][cell] = value
			this.emitChange()
		},

		/** Emit the assembled content. */
		emitChange() {
			this.$emit('update:content', this.assembledContent)
		},

		/**
		 * Validate the form; an empty array means valid.
		 *
		 * @return {string[]} the validation errors.
		 */
		validate() {
			if (!this.source.register || !this.source.schema) {
				return [t('nextcloud-vue', 'A register and schema are required')]
			}
			return []
		},
	},
}
</script>

<style scoped>
.cn-object-list-form {
	display: flex;
	flex-direction: column;
	gap: 12px;
}

.cn-object-list-form__section {
	margin: 8px 0 0;
	font-size: 0.8em;
	text-transform: uppercase;
	letter-spacing: 0.03em;
	color: var(--color-text-maxcontrast);
}

.cn-object-list-form__row2 {
	display: flex;
	gap: 12px;
	align-items: flex-end;
}

/* A text field's box ends 4 px lower than a select's in a bottom-aligned row: NcSelect keeps a
   4 px margin under its box, NcTextField none. Give it the same (nextcloud-vue#3223). */
.cn-object-list-form__row2 > .input-field {
	margin-block-end: var(--default-grid-baseline, 4px);
}

/* Share the row on a single line: controls grow to fill and shrink to fit. */
.cn-object-list-form__row2 > * {
	flex: 1 1 0;
	min-width: 0;
}

/* The row limit is just a small number — pin it narrow (never grow/shrink) so
   Sort by / Direction take the remaining width instead of an equal third. */
.cn-object-list-form__limit {
	flex: 0 0 80px;
	margin-block-end: 2px;
}

/* NcSelect defaults to min-width:260px, which would force the row to overflow
   (horizontal scroll) in narrow panels; let the pickers shrink to share it. */
.cn-object-list-form__row2 :deep(.v-select.select) {
	min-width: 0;
}

.cn-object-list-form__col-row :deep(.button-vue) {
	flex: 0 0 auto;
	min-width: 0;
}

.cn-object-list-form__col-row__header {
	margin-block-end: 2px;
}
</style>
