<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<div class="cn-chart-widget-form">
		<!-- Presentation. -->
		<h4 class="cn-chart-widget-form__section">
			{{ t('nextcloud-vue', 'Chart') }}
		</h4>

		<div class="cn-chart-widget-form__row2">
			<NcSelect
				:modelValue="chartKind"
				:options="chartKindOptions"
				:inputLabel="t('nextcloud-vue', 'Chart type')"
				:clearable="false"
				@update:modelValue="updateField('chartKind', $event)">
				<template #option="{ label: id }">
					{{ optionLabel(id) }}
				</template>
				<template #selected-option="{ label: id }">
					{{ optionLabel(id) }}
				</template>
			</NcSelect>
			<NcSelect
				:modelValue="mode"
				:options="modeOptions"
				:inputLabel="t('nextcloud-vue', 'Breakdown')"
				:clearable="false"
				@update:modelValue="updateField('mode', $event)">
				<template #option="{ label: id }">
					{{ modeLabel(id) }}
				</template>
				<template #selected-option="{ label: id }">
					{{ modeLabel(id) }}
				</template>
			</NcSelect>
		</div>

		<!-- Data source. -->
		<h4 class="cn-chart-widget-form__section">
			{{ t('nextcloud-vue', 'Data source') }}
		</h4>

		<!-- @slot The host's own source choice (a register query or entered values), inside this one Data source section. -->
		<slot name="source" />

		<div class="cn-chart-widget-form__row2">
			<CnRegisterSchemaSelect
				:register="source.register"
				:schema="source.schema"
				@update:register="updateSource('register', $event)"
				@update:schema="updateSource('schema', $event)" />
		</div>

		<!-- Time-series breakdown. -->
		<div v-if="mode === 'timeseries'" class="cn-chart-widget-form__row2">
			<CnFieldPicker
				:value="bucket.field"
				:label="t('nextcloud-vue', 'Date field')"
				:options="dateFields"
				:placeholder="t('nextcloud-vue', 'Name of a date property')"
				@update="updateBucket('field', $event)" />
			<NcSelect
				:modelValue="bucket.interval"
				:options="intervalOptions"
				:inputLabel="t('nextcloud-vue', 'Interval')"
				:clearable="false"
				@update:modelValue="updateBucket('interval', $event)">
				<template #option="{ label: id }">
					{{ optionLabel(id) }}
				</template>
				<template #selected-option="{ label: id }">
					{{ optionLabel(id) }}
				</template>
			</NcSelect>
		</div>

		<!-- One line per value of this field (optional). -->
		<div v-if="mode === 'timeseries'" class="cn-chart-widget-form__row2">
			<CnFieldPicker
				:value="bucket.seriesField"
				:label="t('nextcloud-vue', 'Series field')"
				:options="availableFields"
				:placeholder="t('nextcloud-vue', 'One line per value of this property')"
				@update="updateBucket('seriesField', $event)" />
		</div>

		<!-- Category breakdown. -->
		<div v-else class="cn-chart-widget-form__row2">
			<CnFieldPicker
				:value="group.field"
				:label="t('nextcloud-vue', 'Group by field')"
				:options="availableFields"
				placeholder="stage"
				@update="updateGroup('field', $event)" />
			<NcSelect
				:modelValue="group.sort"
				:options="sortOptions"
				:inputLabel="t('nextcloud-vue', 'Sort')"
				:clearable="false"
				@update:modelValue="updateGroup('sort', $event)">
				<template #option="{ label: id }">
					{{ optionLabel(id) }}
				</template>
				<template #selected-option="{ label: id }">
					{{ optionLabel(id) }}
				</template>
			</NcSelect>
			<NcTextField
				:modelValue="String(group.limit)"
				type="number"
				:label="t('nextcloud-vue', 'Top N')"
				@update:modelValue="updateGroup('limit', Number($event) || 0)" />
		</div>

		<!-- Shared metric (both modes). -->
		<div class="cn-chart-widget-form__row2">
			<NcSelect
				:modelValue="metric"
				:options="metricOptions"
				:inputLabel="t('nextcloud-vue', 'Aggregation')"
				:clearable="false"
				@update:modelValue="updateField('metric', $event)">
				<template #option="{ label: id }">
					{{ optionLabel(id) }}
				</template>
				<template #selected-option="{ label: id }">
					{{ optionLabel(id) }}
				</template>
			</NcSelect>
			<CnFieldPicker
				v-if="metric && metric !== 'count'"
				:value="metricField"
				:label="t('nextcloud-vue', 'Value field')"
				:options="availableFields"
				placeholder="value"
				@update="updateField('metricField', $event)" />
		</div>

		<CnFilterRowsEditor :value="filterRows" :fields="availableFields" @input="onFilterRows" />

		<p v-if="mode === 'timeseries' && timeRangeHint" class="cn-chart-widget-form__hint">
			{{ timeRangeHint }}
		</p>
	</div>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { NcSelect, NcTextField } from '@nextcloud/vue'
import CnFieldPicker from '../CnFieldPicker/CnFieldPicker.vue'
import CnFilterRowsEditor from '../CnFilterRowsEditor/CnFilterRowsEditor.vue'
import CnRegisterSchemaSelect from '../CnRegisterSchemaSelect/CnRegisterSchemaSelect.vue'
import { fetchSchemaPropertyDetails } from '../../utils/fetchSchemaProperties.js'
import { widgetOptionLabel } from '../../utils/widgetOptionLabels.js'
import { filterToRows, rowsToFilter } from '../CnFilterRowsEditor/filterRows.js'

const DEFAULT_CONTENT = Object.freeze({
	chartKind: 'area',
	dataSource: {
		register: '',
		schema: '',
		filter: {},
		bucket: { field: '', interval: 'month', metric: 'count', metricField: '' },
	},
})

/**
 * CnChartWidgetForm — the config sub-form for a `chart` widget.
 *
 * Edits the chart type and the OpenRegister data source in one of two
 * breakdowns: **Over time** (a time-bucket `dataSource.bucket` — date field +
 * interval, range from the dashboard date chip) or **By category** (a
 * `dataSource.groupBy` — group field + sort + top-N). Both share the
 * aggregation metric, value field, and operator filters. Emits `update:content`
 * with `{ chartKind, dataSource }`; `validate()` requires register + schema +
 * the relevant breakdown field, plus a value field for non-count metrics. Used
 * by both `CnAddWidgetModal` and the cog `CnWidgetStyleEditorModal`.
 */
export default {
	name: 'CnChartWidgetForm',

	components: {
		NcTextField,
		NcSelect,
		CnFilterRowsEditor,
		CnFieldPicker,
		CnRegisterSchemaSelect,
	},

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

		/**
		 * The line under an Over time breakdown about where its time range
		 * comes from. `null` keeps the built-in text; `''` hides it, for a
		 * host that explains its own period choice (a period field that
		 * starts on None, where the built-in text would not hold).
		 *
		 * @type {string|null}
		 */
		periodHint: {
			type: String,
			default: null,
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
		const ds = initial.dataSource || {}
		const bucket = ds.bucket || {}
		const group = ds.groupBy || {}
		const isCategory = !!ds.groupBy
		const filter = ds.filter && typeof ds.filter === 'object' ? ds.filter : {}
		return {
			chartKind: initial.chartKind ?? DEFAULT_CONTENT.chartKind,
			mode: isCategory ? 'category' : 'timeseries',
			source: { register: ds.register ?? '', schema: ds.schema ?? '' },
			// Shared metric — read from whichever breakdown the saved source used.
			metric: (isCategory ? group.metric : bucket.metric) ?? 'count',
			metricField: (isCategory ? group.metricField : bucket.metricField) ?? '',
			bucket: {
				field: bucket.field ?? '',
				interval: bucket.interval ?? 'month',
				seriesField: bucket.seriesField ?? '',
				seriesFields: Array.isArray(bucket.seriesFields) ? bucket.seriesFields : [],
			},

			group: { field: group.field ?? '', sort: group.sort ?? 'desc', limit: Number.isFinite(group.limit) ? group.limit : 8 },
			filterRows: filterToRows(filter),
			availableFields: [],
			/** The schema's date and date-time properties (#3222); every property when the schema gives no formats. */
			dateFields: [],
		}
	},

	computed: {
		/**
		 * The time-range line under an Over time breakdown: the host's
		 * `periodHint`, else the built-in text.
		 *
		 * @return {string}
		 */
		timeRangeHint() {
			return this.periodHint ?? t('nextcloud-vue', 'The time range follows the dashboard date chip.')
		},

		/** Chart-type options understood by CnChartWidget / ApexCharts. */
		chartKindOptions() {
			return ['area', 'line', 'bar', 'pie', 'donut']
		},

		/** Breakdown mode ids. */
		modeOptions() {
			return ['timeseries', 'category']
		},

		/** Time-bucket interval options (normalised case-insensitively downstream). */
		intervalOptions() {
			return ['day', 'week', 'month', 'quarter', 'year']
		},

		/** Aggregation metric options. */
		metricOptions() {
			return ['count', 'sum', 'avg', 'min', 'max']
		},

		/** Group sort options. */
		sortOptions() {
			return ['desc', 'asc']
		},

		/** The assembled content blob from the current field values. */
		assembledContent() {
			const ds = {
				register: this.source.register,
				schema: this.source.schema,
				filter: rowsToFilter(this.filterRows),
			}
			if (this.mode === 'category') {
				ds.groupBy = {
					field: this.group.field,
					metric: this.metric,
					metricField: this.metricField,
					sort: this.group.sort,
					limit: this.group.limit,
				}
			} else {
				ds.bucket = {
					field: this.bucket.field,
					interval: this.bucket.interval,
					metric: this.metric,
					metricField: this.metricField,
				}
				if (this.bucket.seriesField) {
					ds.bucket.seriesField = this.bucket.seriesField
				}
				if (this.bucket.seriesFields.length) {
					ds.bucket.seriesFields = this.bucket.seriesFields
				}
			}
			return { chartKind: this.chartKind, dataSource: ds }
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

		/**
		 * The words a dropdown shows for a stored option value (#3221).
		 *
		 * @param {string} id The stored value.
		 * @return {string} The label.
		 */
		optionLabel(id) {
			return widgetOptionLabel(id)
		},

		/**
		 * Resolve the schema's properties for the dropdowns: all of them, and
		 * for the Date field only those with a date or date-time format (#3222).
		 * A schema that gives no formats (its properties sampled from an
		 * object) offers every property there too.
		 *
		 * @return {Promise<void>}
		 */
		async loadFields() {
			const details = await fetchSchemaPropertyDetails(this.source.register, this.source.schema)
			this.availableFields = details.map((p) => p.key)
			const typed = details.some((p) => p.format !== null || p.type !== null)
			this.dateFields = typed
				? details.filter((p) => p.format === 'date' || p.format === 'date-time').map((p) => p.key)
				: this.availableFields
		},

		/**
		 * Human label for a breakdown mode.
		 *
		 * @param {'category'|'timeseries'} id The breakdown-mode id from `modeOptions`.
		 * @return {string} The translated label for the mode dropdown.
		 */
		modeLabel(id) {
			return id === 'category' ? t('nextcloud-vue', 'By category') : t('nextcloud-vue', 'Over time')
		},

		/**
		 * Set a top-level field and emit.
		 *
		 * @param {'chartKind'|'mode'|'metric'|'metricField'} field The data key to write.
		 * @param {string} value The new value for that key.
		 * @return {void}
		 */
		updateField(field, value) {
			this[field] = value
			this.emitChange()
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
		 * Set a bucket sub-field and emit (timeseries breakdown).
		 *
		 * @param {'field'|'interval'|'seriesField'} field The `bucket` sub-key to write.
		 * @param {string} value The date field name, or an `intervalOptions` value.
		 * @return {void}
		 */
		updateBucket(field, value) {
			this.bucket[field] = value
			this.emitChange()
		},

		/**
		 * Set a group sub-field and emit (category breakdown).
		 *
		 * @param {'field'|'sort'|'limit'} field The `group` sub-key to write.
		 * @param {string|number} value The field name, a `sortOptions` value, or the slice limit.
		 * @return {void}
		 */
		updateGroup(field, value) {
			this.group[field] = value
			this.emitChange()
		},

		/**
		 * Receive updated filter rows from the shared editor.
		 *
		 * @param {Array<{key: string, op: string, value: string}>} rows The
		 *   editor's full row list, serialised back to an OpenRegister filter
		 *   object by `rowsToFilter()` when the content blob is assembled.
		 * @return {void}
		 */
		onFilterRows(rows) {
			this.filterRows = rows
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
			const errors = []
			if (!this.source.register || !this.source.schema) {
				errors.push(t('nextcloud-vue', 'A register and schema are required'))
			}
			if (this.mode === 'category' && (!this.group.field || this.group.field.trim() === '')) {
				errors.push(t('nextcloud-vue', 'A group-by field is required'))
			}
			if (this.mode === 'timeseries' && (!this.bucket.field || this.bucket.field.trim() === '')) {
				errors.push(t('nextcloud-vue', 'A date field is required'))
			}
			if (this.metric !== 'count' && (!this.metricField || this.metricField.trim() === '')) {
				errors.push(t('nextcloud-vue', 'A value field is required for sum / avg / min / max'))
			}
			return errors
		},
	},
}
</script>

<style scoped>
.cn-chart-widget-form {
	display: flex;
	flex-direction: column;
	gap: 12px;
}

.cn-chart-widget-form__section {
	margin: 8px 0 0;
	font-size: 0.8em;
	text-transform: uppercase;
	letter-spacing: 0.03em;
	color: var(--color-text-maxcontrast);
}

.cn-chart-widget-form__hint {
	font-size: 0.85em;
	color: var(--color-text-maxcontrast);
	margin: 0;
}

.cn-chart-widget-form__row2 {
	display: flex;
	gap: 12px;
	align-items: flex-end;
}

/* A text field's box ends 4 px lower than a select's in a bottom-aligned row: NcSelect keeps a
   4 px margin under its box, NcTextField none. Give it the same (nextcloud-vue#3223). */
.cn-chart-widget-form__row2 > .input-field {
	margin-block-end: var(--default-grid-baseline, 4px);
}

.cn-chart-widget-form__row2 > * {
	flex: 1;
	min-width: 0;
}
</style>
