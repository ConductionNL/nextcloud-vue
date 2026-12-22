<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->
<template>
	<CnDialog
		:name="title"
		width="form"
		:noClose="busy"
		data-testid="cn-bulk-edit-dialog"
		@closing="close">
		<div v-if="job === null" class="cn-bulk-edit-dialog">
			<p class="cn-bulk-edit-dialog__scope" data-testid="cn-bulk-edit-scope">
				{{ scopeText }}
			</p>

			<template v-if="mode === 'field'">
				<div class="cn-bulk-edit-dialog__field">
					<label :for="fieldPickerId" class="cn-bulk-edit-dialog__label">{{ t('nextcloud-vue', 'Field') }}</label>
					<select :id="fieldPickerId"
						v-model="fieldKey"
						class="cn-bulk-edit-dialog__select"
						data-testid="cn-bulk-edit-field">
						<option v-for="entry in offeredFields" :key="entry.key" :value="entry.key">
							{{ entry.label }}
						</option>
					</select>
				</div>

				<div v-if="rendered && !clear" class="cn-bulk-edit-dialog__field" data-testid="cn-bulk-edit-value">
					<component :is="rendered.tag" v-bind="rendered.props" v-on="rendered.listeners">
						<template v-if="rendered.kind === 'boolean'">
							{{ rendered.labelText }}
						</template>
					</component>
				</div>

				<NcCheckboxRadioSwitch :modelValue="clear"
					data-testid="cn-bulk-edit-clear"
					@update:modelValue="clear = $event">
					{{ t('nextcloud-vue', 'Clear this field on every selected item') }}
				</NcCheckboxRadioSwitch>
			</template>

			<template v-else>
				<NcLoadingIcon v-if="loadingSteps" :size="24" />
				<p v-else-if="steps.length === 0" class="cn-bulk-edit-dialog__empty" data-testid="cn-bulk-edit-no-steps">
					{{ t('nextcloud-vue', 'No step is available on the selected items.') }}
				</p>
				<fieldset v-else class="cn-bulk-edit-dialog__steps" data-testid="cn-bulk-edit-steps">
					<legend class="cn-bulk-edit-dialog__label">
						{{ t('nextcloud-vue', 'Step') }}
					</legend>
					<NcCheckboxRadioSwitch v-for="step in steps"
						:key="step.action"
						type="radio"
						name="cn-bulk-edit-step"
						:value="step.action"
						:modelValue="stepAction"
						:data-testid="`cn-bulk-edit-step-${step.action}`"
						@update:modelValue="stepAction = $event">
						{{ stepText(step) }}
					</NcCheckboxRadioSwitch>
				</fieldset>
			</template>

			<p v-if="refusal"
				class="cn-bulk-edit-dialog__error"
				role="alert"
				data-testid="cn-bulk-edit-refusal">
				{{ refusal }}
			</p>
		</div>

		<CnBulkJobProgress v-else
			:job="job"
			:rowHref="rowHref"
			data-testid="cn-bulk-edit-job"
			@update:job="job = $event"
			@finished="onFinished" />

		<template #actions>
			<NcButton :disabled="busy" data-testid="cn-bulk-edit-cancel" @click="close">
				{{ job !== null ? t('nextcloud-vue', 'Close') : t('nextcloud-vue', 'Cancel') }}
			</NcButton>
			<NcButton v-if="job === null"
				variant="primary"
				:disabled="!canPreview || busy"
				data-testid="cn-bulk-edit-preview"
				@click="preview">
				{{ t('nextcloud-vue', 'Preview') }}
			</NcButton>
		</template>
	</CnDialog>
</template>

<script>
import { emit } from '@nextcloud/event-bus'
import { translatePlural as n, translate as t } from '@nextcloud/l10n'
import { NcButton, NcCheckboxRadioSwitch, NcLoadingIcon } from '@nextcloud/vue'
import { cnRenderFormField } from '../../composables/cnFormFieldRenderer.js'
import { BULK_ACTION_IDS, BulkJobRefusal, useBulkJob } from '../../composables/useBulkJob.js'
import { readAvailableActions } from '../../composables/useLifecycleTransitions.js'
import { isBulkJobFinished, resolveOpenRegisterId } from '../../utils/bulkJobApi.js'
import { CnBulkJobProgress } from '../CnBulkJobProgress/index.js'
import { CnDialog } from '../CnDialog/index.js'
import { bulkFieldsOf, selectionFor, setFieldParameters, unionOfAvailableActions } from './bulkEdit.js'

/** The page refresh channel the built-in widgets listen on. */
const PAGE_REFRESH = 'cn:page:refresh'

/** Gives each dialog its own control ids. */
let dialogSeq = 0

/**
 * CnBulkEditDialog — changes one field, or runs one lifecycle step, on every
 * selected row as ONE OpenRegister bulk job. Nothing is written until the
 * user has read the preview ("38 will change, 2 are skipped, here is why")
 * and applied it; the preview and the outcome render in `CnBulkJobProgress`.
 *
 * `CnIndexPage` mounts it for its built-in **Change a field** (`bulkEdit`)
 * and **Run a step** (`bulkTransitions`) selection-strip actions. A host can
 * mount it on its own list too.
 *
 * - `mode: 'field'` offers only `fields` (the page's `bulkEdit.fields`) and
 *   renders the chosen one with the shared form field renderer. An untouched
 *   empty value sends nothing; "Clear this field" sends `null`. The job runs
 *   `openregister:set-properties`.
 * - `mode: 'step'` asks OpenRegister which lifecycle actions each selected
 *   row allows (`available-actions`) and offers those present on at least one
 *   row, with how many rows allow each. Rows that do not allow it are
 *   reported as skipped by the preview, with OpenRegister's reason. The job
 *   runs `openregister:transition`.
 *
 * ```vue
 * <CnBulkEditDialog
 *   mode="field"
 *   :fields="['theme', 'status']"
 *   :schema="schema"
 *   register="publications"
 *   schema-ref="publication"
 *   :selected-ids="selectedIds"
 *   @close="open = false"
 *   @done="refresh" />
 * ```
 *
 * @spec openspec/specs/index-page/spec.md#requirement-the-selection-strip-changes-one-field-on-every-selected-row
 * @spec openspec/specs/index-page/spec.md#requirement-the-selection-strip-runs-one-lifecycle-step-on-every-selected-row
 */
export default {
	name: 'CnBulkEditDialog',

	components: { CnBulkJobProgress, CnDialog, NcButton, NcCheckboxRadioSwitch, NcLoadingIcon },

	props: {
		/**
		 * `'field'` changes one field (Change a field); `'step'` runs one lifecycle action (Run a step).
		 */
		mode: {
			type: String,
			default: 'field',
			validator: (value) => ['field', 'step'].includes(value),
		},

		/**
		 * The property keys a user may change in bulk (`bulkEdit.fields`). Only these are offered, in this order.
		 *
		 * @type {Array<string>}
		 */
		fields: { type: Array, default: () => [] },

		/** The page's schema object, whose `properties` describe the offered fields. */
		schema: { type: Object, default: null },

		/** The register, as an OpenRegister id or slug. A bulk job takes ids; a slug is resolved once. */
		register: { type: [String, Number], default: '' },

		/** The schema, as an OpenRegister id or slug. Defaults to `schema.id`. */
		schemaRef: { type: [String, Number], default: '' },

		/**
		 * The ticked row ids.
		 *
		 * @type {Array<string|number>}
		 */
		selectedIds: { type: Array, default: () => [] },

		/**
		 * The page's list query, when the user chose every matching row ("Select all N matching").
		 * The job then selects by this query instead of by `selectedIds`.
		 */
		query: { type: Object, default: null },

		/** How many rows the query selection holds, for the sentence above the form. */
		total: { type: Number, default: 0 },

		/**
		 * Where a row of the outcome opens: `(row) => url`, forwarded to `CnBulkJobProgress`.
		 *
		 * @type {Function|null}
		 */
		rowHref: { type: Function, default: null },

		/** Translator for schema labels (the page's `cnTranslate`). */
		translate: { type: Function, default: null },
	},

	emits: ['close', 'done', 'running'],

	setup() {
		return { bulkJob: useBulkJob() }
	},

	data() {
		dialogSeq++
		return {
			fieldPickerId: `cn-bulk-edit-field-${dialogSeq}`,
			fieldKey: '',
			value: undefined,
			clear: false,
			steps: [],
			stepAction: '',
			loadingSteps: false,
			job: null,
			busy: false,
			refusal: '',
		}
	},

	computed: {
		offeredFields() {
			return bulkFieldsOf(this.schema, this.fields, this.translate || undefined)
		},

		field() {
			return this.offeredFields.find((f) => f.key === this.fieldKey) || null
		},

		rendered() {
			if (!this.field) {
				return null
			}
			return cnRenderFormField({
				field: this.field,
				value: this.value,
				onInput: (next) => { this.value = next },
			})
		},

		count() {
			return this.query ? this.total : this.selectedIds.length
		},

		title() {
			return this.mode === 'field' ? t('nextcloud-vue', 'Change a field') : t('nextcloud-vue', 'Run a step')
		},

		scopeText() {
			return this.query
				? n('nextcloud-vue', 'All %n matching item', 'All %n matching items', this.count)
				: n('nextcloud-vue', '%n selected item', '%n selected items', this.count)
		},

		parameters() {
			if (this.mode === 'field') {
				return setFieldParameters(this.fieldKey, this.value, this.clear)
			}
			return this.stepAction ? { action: this.stepAction } : null
		},

		canPreview() {
			return this.parameters !== null && this.count > 0
		},
	},

	watch: {
		fieldKey() {
			this.value = undefined
			this.clear = false
		},
	},

	created() {
		// Offered fields stay as the page declared them; the first is preselected.
		this.fieldKey = this.offeredFields.length > 0 ? this.offeredFields[0].key : ''
		if (this.mode === 'step') {
			this.loadSteps()
		}
	},

	methods: {
		t,

		/**
		 * Ask each selected row which steps it allows, and offer their union.
		 *
		 * @return {Promise<void>}
		 */
		async loadSteps() {
			this.loadingSteps = true
			try {
				const answers = await Promise.all(this.selectedIds.map((id) => readAvailableActions(id)))
				this.steps = unionOfAvailableActions(answers)
				this.stepAction = this.steps.length > 0 ? this.steps[0].action : ''
			} finally {
				this.loadingSteps = false
			}
		},

		/**
		 * @param {{label: string, count: number}} step A step.
		 * @return {string} "Publish (10 of 12)".
		 */
		stepText(step) {
			return t('nextcloud-vue', '{step} ({count} of {total})', { step: step.label, count: step.count, total: this.selectedIds.length })
		},

		/**
		 * Create the job as a preview. Nothing is written until it is applied.
		 *
		 * @return {Promise<void>}
		 */
		async preview() {
			if (!this.canPreview) {
				return
			}
			this.busy = true
			this.refusal = ''
			try {
				const schemaRef = this.schemaRef || (this.schema && this.schema.id) || ''
				const [register, schema] = await Promise.all([
					resolveOpenRegisterId('registers', this.register),
					resolveOpenRegisterId('schemas', schemaRef, /^\d+$/.test(String(this.register)) ? '' : String(this.register)),
				])
				this.job = await this.bulkJob.preview({
					action: this.mode === 'field' ? BULK_ACTION_IDS.setField : BULK_ACTION_IDS.transition,
					parameters: this.parameters,
					selection: selectionFor(this.selectedIds, this.query),
					register,
					schema,
				})
			} catch (failure) {
				this.refusal = this.refusalText(failure)
			} finally {
				this.busy = false
			}
		},

		/**
		 * @param {Error} failure The error.
		 * @return {string} The sentence to show.
		 */
		refusalText(failure) {
			if (failure instanceof BulkJobRefusal && failure.reason === 'ceiling' && failure.details && failure.details.ceiling) {
				return t('nextcloud-vue', 'This instance changes at most {ceiling} items in one go, and this selection holds {count}. Nothing was changed.', {
					ceiling: failure.details.ceiling,
					count: failure.details.count ?? this.count,
				})
			}
			return (failure && failure.message) || t('nextcloud-vue', 'The change could not be prepared.')
		},

		/**
		 * The job stopped: tell the page to re-read its list.
		 *
		 * @param {object} job The finished job.
		 */
		onFinished(job) {
			emit(PAGE_REFRESH, {})
			/**
			 * @event done The job ran to its end. Payload: the finished job.
			 * @type {object}
			 */
			this.$emit('done', job)
		},

		/** Close, unless a request is in flight. A job still writing is handed to the page first. */
		close() {
			if (this.busy) {
				return
			}
			if (this.job !== null && this.job.state !== 'previewed' && !isBulkJobFinished(this.job)) {
				/**
				 * @event running The dialog closed over a job that is still writing. Payload: the job as last read.
				 * @type {object}
				 */
				this.$emit('running', this.job)
			}
			/** @event close The dialog was closed. */
			this.$emit('close')
		},
	},
}
</script>

<style scoped>
.cn-bulk-edit-dialog {
	display: flex;
	flex-direction: column;
	gap: 12px;
}

.cn-bulk-edit-dialog__field {
	display: flex;
	flex-direction: column;
	gap: 4px;
}

.cn-bulk-edit-dialog__label {
	font-weight: bold;
}

.cn-bulk-edit-dialog__select {
	width: 100%;
}

.cn-bulk-edit-dialog__steps {
	border: none;
	margin: 0;
	padding: 0;
}

.cn-bulk-edit-dialog__scope,
.cn-bulk-edit-dialog__empty {
	color: var(--color-text-maxcontrast);
	margin: 0;
}

.cn-bulk-edit-dialog__error {
	color: var(--color-error-text);
	margin: 0;
}
</style>
