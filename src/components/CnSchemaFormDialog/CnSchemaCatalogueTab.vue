<template>
	<div class="cn-schema-form__form-editor cn-schema-catalogue">
		<NcSelect
			:modelValue="selectedClassification"
			:disabled="loading"
			:options="classificationChoices"
			:clearable="true"
			label="label"
			trackBy="id"
			:inputLabel="t('nextcloud-vue', 'Classification')"
			:placeholder="t('nextcloud-vue', 'Not classified')"
			@update:modelValue="setClassification" />
		<p class="cn-schema-catalogue__hint">
			{{ t('nextcloud-vue', 'The classification describes the record type. It does not change who may read it.') }}
		</p>

		<h3>{{ t('nextcloud-vue', 'Maintainer') }}</h3>
		<NcTextField :modelValue="field('maintainer', 'organisation')"
			:disabled="loading"
			:label="t('nextcloud-vue', 'Organisation')"
			@update:modelValue="setField('maintainer', 'organisation', $event)" />
		<NcTextField :modelValue="field('maintainer', 'department')"
			:disabled="loading"
			:label="t('nextcloud-vue', 'Department')"
			@update:modelValue="setField('maintainer', 'department', $event)" />

		<h3>{{ t('nextcloud-vue', 'Contact person') }}</h3>
		<NcTextField :modelValue="field('contact', 'name')"
			:disabled="loading"
			:label="t('nextcloud-vue', 'Name')"
			@update:modelValue="setField('contact', 'name', $event)" />
		<NcTextField :modelValue="field('contact', 'email')"
			:disabled="loading"
			type="email"
			:label="t('nextcloud-vue', 'Contact e-mail')"
			@update:modelValue="setField('contact', 'email', $event)" />

		<h3>{{ t('nextcloud-vue', 'Source and upkeep') }}</h3>
		<NcTextField :modelValue="field(null, 'sourceSystem')"
			:disabled="loading"
			:label="t('nextcloud-vue', 'Source system')"
			@update:modelValue="setField(null, 'sourceSystem', $event)" />
		<NcSelect
			:modelValue="selectedFrequency"
			:disabled="loading"
			:options="frequencyChoices"
			:clearable="true"
			label="label"
			trackBy="id"
			:inputLabel="t('nextcloud-vue', 'Update frequency')"
			@update:modelValue="setFrequency" />
		<NcTextField :modelValue="field(null, 'documentationUrl')"
			:disabled="loading"
			type="url"
			:label="t('nextcloud-vue', 'Documentation URL')"
			@update:modelValue="setField(null, 'documentationUrl', $event)" />
		<NcTextField :modelValue="labelsInput"
			:disabled="loading"
			:label="t('nextcloud-vue', 'Labels, separated by commas')"
			@update:modelValue="setLabels" />
	</div>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { NcSelect, NcTextField } from '@nextcloud/vue'

/**
 * The classifications OpenRegister accepts, in its order.
 *
 * @type {string[]}
 */
export const DEFAULT_CLASSIFICATIONS = ['open', 'internal', 'confidential', 'strictly-confidential']

/**
 * The update frequencies OpenRegister accepts, in its order.
 *
 * @type {string[]}
 */
export const DEFAULT_UPDATE_FREQUENCIES = ['realtime', 'daily', 'weekly', 'monthly', 'yearly', 'irregular']

/**
 * Turn a vocabulary (ids, or `{ id, label }`) into select options with a readable label.
 *
 * @param {Array<string|{id: string, label?: string}>} vocabulary The vocabulary.
 * @param {(id: string) => string} labelOf Gives the built-in label for an id, or ''.
 * @return {Array<{id: string, label: string}>}
 */
function toOptions(vocabulary, labelOf) {
	return (vocabulary || []).map((entry) => {
		const id = typeof entry === 'object' && entry !== null ? entry.id : entry
		const given = typeof entry === 'object' && entry !== null ? entry.label : ''
		return { id, label: given || labelOf(id) || id }
	})
}

/**
 * CnSchemaCatalogueTab — Catalogue tab for CnSchemaFormDialog.
 *
 * Edits the schema's `classification` and its `catalogue` block (maintainer,
 * contact, source system, update frequency, documentation URL, labels).
 * Mutates schemaItem directly; empty fields are pruned by the dialog on confirm.
 */
export default {
	name: 'CnSchemaCatalogueTab',
	components: {
		NcSelect,
		NcTextField,
	},

	props: {
		/** The full schema item — mutated directly */
		schemaItem: { type: Object, required: true },
		/** Disable state */
		loading: { type: Boolean, default: false },
		/** Classification vocabulary: ids or `{ id, label }` */
		classificationOptions: { type: Array, default: () => DEFAULT_CLASSIFICATIONS },
		/** Update frequency vocabulary: ids or `{ id, label }` */
		updateFrequencyOptions: { type: Array, default: () => DEFAULT_UPDATE_FREQUENCIES },
	},

	data() {
		const labels = this.schemaItem.catalogue ? this.schemaItem.catalogue.labels : null
		return {
			// The typed text, kept as typed so a trailing comma survives a keystroke.
			labelsInput: Array.isArray(labels) ? labels.join(', ') : '',
		}
	},

	computed: {
		classificationChoices() {
			const labels = {
				open: t('nextcloud-vue', 'Public'),
				internal: t('nextcloud-vue', 'Internal'),
				confidential: t('nextcloud-vue', 'Confidential'),
				'strictly-confidential': t('nextcloud-vue', 'Strictly confidential'),
			}
			return toOptions(this.classificationOptions, (id) => labels[id])
		},

		frequencyChoices() {
			const labels = {
				realtime: t('nextcloud-vue', 'Continuous'),
				daily: t('nextcloud-vue', 'Daily'),
				weekly: t('nextcloud-vue', 'Weekly'),
				monthly: t('nextcloud-vue', 'Monthly'),
				yearly: t('nextcloud-vue', 'Yearly'),
				irregular: t('nextcloud-vue', 'Irregular'),
			}
			return toOptions(this.updateFrequencyOptions, (id) => labels[id])
		},

		selectedClassification() {
			return this.classificationChoices.find((option) => option.id === this.schemaItem.classification) || null
		},

		selectedFrequency() {
			const frequency = this.schemaItem.catalogue ? this.schemaItem.catalogue.updateFrequency : null
			return this.frequencyChoices.find((option) => option.id === frequency) || null
		},

		/** Local alias to avoid vue/no-mutating-props on writes */
		schema() {
			return this.schemaItem
		},
	},

	methods: {
		t,

		/**
		 * Read a catalogue field, top level when group is null.
		 *
		 * @param {string|null} group The nested block (maintainer, contact) or null.
		 * @param {string} key The field.
		 * @return {string}
		 */
		field(group, key) {
			const catalogue = this.schemaItem.catalogue || {}
			const holder = group === null ? catalogue : (catalogue[group] || {})
			return holder[key] || ''
		},

		/**
		 * Write a catalogue field, creating the block and group on first use.
		 *
		 * @param {string|null} group The nested block (maintainer, contact) or null.
		 * @param {string} key The field.
		 * @param {string|string[]|null} value The value.
		 */
		setField(group, key, value) {
			const catalogue = { ...(this.schema.catalogue || {}) }
			if (group === null) {
				catalogue[key] = value
			} else {
				catalogue[group] = { ...(catalogue[group] || {}), [key]: value }
			}
			this.schema.catalogue = catalogue
		},

		setClassification(option) {
			this.schema.classification = option ? option.id : null
		},

		setFrequency(option) {
			this.setField(null, 'updateFrequency', option ? option.id : null)
		},

		setLabels(text) {
			this.labelsInput = text
			const labels = String(text || '').split(',').map((label) => label.trim()).filter((label) => label !== '')
			this.setField(null, 'labels', labels)
		},
	},
}
</script>

<style scoped>
.cn-schema-catalogue__hint {
	color: var(--color-text-maxcontrast);
	margin: 0 0 8px;
}
</style>
