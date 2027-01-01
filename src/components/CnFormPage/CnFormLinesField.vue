<!--
  - SPDX-FileCopyrightText: 2027 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->
<template>
	<fieldset class="cn-form-lines" data-testid="cn-form-lines">
		<legend class="cn-form-lines__legend">
			{{ label }}
		</legend>
		<div
			v-for="(row, index) in rows"
			:key="index"
			class="cn-form-lines__row"
			data-testid="cn-form-lines-row"
			:data-row-index="index">
			<div
				v-for="sub in subFields"
				:key="sub.key"
				class="cn-form-lines__cell"
				:data-sub-key="sub.key">
				<component
					:is="renderSub(sub, row, index).tag"
					v-if="renderSub(sub, row, index)"
					v-bind="renderSub(sub, row, index).props"
					v-on="renderSub(sub, row, index).listeners">
					<template v-if="renderSub(sub, row, index).kind === 'boolean'">
						{{ renderSub(sub, row, index).labelText }}
					</template>
				</component>
				<p
					v-if="rowError(index, sub.key) && !nativeError(sub, row, index)"
					class="cn-form-lines__error"
					role="alert"
					data-testid="cn-form-lines-error">
					{{ rowError(index, sub.key) }}
				</p>
			</div>
			<NcButton
				v-if="!disabled"
				type="button"
				variant="tertiary"
				class="cn-form-lines__remove"
				data-testid="cn-form-lines-remove"
				:disabled="rows.length <= minRows"
				:aria-label="t('nextcloud-vue', 'Remove row {number}', { number: index + 1 })"
				@click="removeRow(index)">
				{{ t('nextcloud-vue', 'Remove') }}
			</NcButton>
		</div>
		<NcButton
			v-if="!disabled"
			type="button"
			class="cn-form-lines__add"
			data-testid="cn-form-lines-add"
			:disabled="full"
			@click="addRow">
			{{ addText }}
		</NcButton>
	</fieldset>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { NcButton } from '@nextcloud/vue'
import { cnRenderFormField } from '../../composables/cnFormFieldRenderer.js'
import { emptyRows, minRowsOf } from '../../utils/formLines.js'

/**
 * The rows of a form page `lines` field: each row holds the field's own
 * sub-fields, with an Add button below the rows and a Remove button per row.
 * The value is an array of objects, one per row, in the order shown.
 *
 * Used by CnFormPage for `{ "type": "lines", "fields": [ ... ] }`; not part
 * of the public component set.
 */
export default {
	name: 'CnFormLinesField',

	components: { NcButton },

	props: {
		/**
		 * The rows (v-model): one object per row, keyed by sub-field key.
		 *
		 * @type {Array<object>}
		 */
		modelValue: {
			type: Array,
			default: null,
		},

		/**
		 * The sub-fields of one row, in the formField shape CnFormPage renders.
		 *
		 * @type {Array<object>}
		 */
		fields: {
			type: Array,
			default: () => [],
		},

		/** The visible name of the field, used as the group's legend. */
		label: {
			type: String,
			default: '',
		},

		/** Fewest rows; Remove is disabled while this many are left (at least 1). */
		minItems: {
			type: Number,
			default: 1,
		},

		/** Most rows; Add is disabled once there are this many. 0 means no limit. */
		maxItems: {
			type: Number,
			default: 0,
		},

		/** Text of the Add button; defaults to "Add row". */
		addLabel: {
			type: String,
			default: '',
		},

		/**
		 * Errors per row: `rowErrors[index][subKey]` is the message for that cell.
		 *
		 * @type {Array<object>}
		 */
		rowErrors: {
			type: Array,
			default: () => [],
		},

		/** Translator for sub-field labels, as CnFormPage passes to its own fields. */
		translate: {
			type: Function,
			default: null,
		},

		/** Hide the Add and Remove buttons. */
		disabled: {
			type: Boolean,
			default: false,
		},
	},

	emits: ['update:modelValue'],

	computed: {
		minRows() {
			return minRowsOf({ minItems: this.minItems })
		},

		rows() {
			if (Array.isArray(this.modelValue)) {
				return this.modelValue
			}
			return emptyRows(this.minRows)
		},

		subFields() {
			return this.fields.filter((f) => f && typeof f === 'object' && typeof f.key === 'string' && f.key !== '')
		},

		full() {
			return this.maxItems > 0 && this.rows.length >= this.maxItems
		},

		addText() {
			return this.addLabel || t('nextcloud-vue', 'Add row')
		},
	},

	methods: {
		t,

		rowError(index, key) {
			const errors = this.rowErrors[index]
			return errors && typeof errors[key] === 'string' ? errors[key] : ''
		},

		renderSub(sub, row, index) {
			return cnRenderFormField({
				field: sub,
				value: row ? row[sub.key] : undefined,
				values: row || {},
				onInput: (next) => this.setCell(index, sub.key, next),
				t: this.translate || undefined,
				error: this.rowError(index, sub.key) || null,
			})
		},

		nativeError(sub, row, index) {
			const rendered = this.renderSub(sub, row, index)
			return !!(rendered && rendered.props && rendered.props.error === true)
		},

		setCell(index, key, value) {
			const next = this.rows.map((row, i) => (i === index ? { ...(row || {}), [key]: value } : row))
			this.emitRows(next)
		},

		addRow() {
			if (this.full) {
				return
			}
			this.emitRows([...this.rows, {}])
		},

		removeRow(index) {
			if (this.rows.length <= this.minRows) {
				return
			}
			this.emitRows(this.rows.filter((_, i) => i !== index))
		},

		emitRows(next) {
			/**
			 * The rows after an edit, add or remove.
			 *
			 * @event update:modelValue
			 * @type {Array<object>}
			 */
			this.$emit('update:modelValue', next)
		},
	},
}

</script>

<style scoped>
.cn-form-lines {
	display: flex;
	flex-direction: column;
	gap: 8px;
	margin: 0;
	padding: 8px 12px 12px;
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius-large);
}

.cn-form-lines__legend {
	padding: 0 4px;
	font-weight: bold;
}

.cn-form-lines__row {
	display: flex;
	flex-wrap: wrap;
	align-items: flex-end;
	gap: 8px;
	padding-bottom: 8px;
	border-bottom: 1px solid var(--color-border-dark);
}

.cn-form-lines__cell {
	flex: 1 1 160px;
	min-width: 0;
}

.cn-form-lines__error {
	margin: 4px 0 0;
	color: var(--color-error-text);
}

.cn-form-lines__add {
	align-self: flex-start;
}
</style>
