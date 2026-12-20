<template>
	<div class="cn-schema-form__catalogue">
		<p class="cn-schema-form__catalogue-intro">
			{{ t('nextcloud-vue', 'How a data catalogue describes this record type. The classification is descriptive only: it never changes who may read the schema or its objects.') }}
		</p>

		<NcSelect
			:modelValue="optionOf(vocabulary.classifications, schemaItem.classification)"
			:options="vocabulary.classifications || []"
			:disabled="loading"
			:clearable="true"
			label="label"
			trackBy="id"
			:inputLabel="t('nextcloud-vue', 'Classification')"
			data-testid="cn-schema-catalogue-classification"
			@update:modelValue="setClassification" />

		<NcSelect
			:modelValue="optionOf(vocabulary.updateFrequencies, catalogue.updateFrequency)"
			:options="vocabulary.updateFrequencies || []"
			:disabled="loading"
			:clearable="true"
			label="label"
			trackBy="id"
			:inputLabel="t('nextcloud-vue', 'Update frequency')"
			data-testid="cn-schema-catalogue-frequency"
			@update:modelValue="setField('updateFrequency', $event ? $event.id : null)" />

		<div class="cn-schema-form__catalogue-pair">
			<NcTextField
				:modelValue="catalogue.maintainer?.organisation || ''"
				:disabled="loading"
				:label="t('nextcloud-vue', 'Maintaining organisation')"
				@update:modelValue="setPart('maintainer', 'organisation', $event)" />
			<NcTextField
				:modelValue="catalogue.maintainer?.department || ''"
				:disabled="loading"
				:label="t('nextcloud-vue', 'Department')"
				@update:modelValue="setPart('maintainer', 'department', $event)" />
		</div>

		<div class="cn-schema-form__catalogue-pair">
			<NcTextField
				:modelValue="catalogue.contact?.name || ''"
				:disabled="loading"
				:label="t('nextcloud-vue', 'Contact name')"
				@update:modelValue="setPart('contact', 'name', $event)" />
			<NcTextField
				:modelValue="catalogue.contact?.email || ''"
				:disabled="loading"
				type="email"
				:label="t('nextcloud-vue', 'Contact email')"
				@update:modelValue="setPart('contact', 'email', $event)" />
		</div>

		<NcTextField
			:modelValue="catalogue.sourceSystem || ''"
			:disabled="loading"
			:label="t('nextcloud-vue', 'Source system')"
			@update:modelValue="setField('sourceSystem', $event)" />
		<NcTextField
			:modelValue="catalogue.documentationUrl || ''"
			:disabled="loading"
			:label="t('nextcloud-vue', 'Documentation link')"
			@update:modelValue="setField('documentationUrl', $event)" />
		<NcTextField
			:modelValue="(catalogue.labels || []).join(', ')"
			:disabled="loading"
			:label="t('nextcloud-vue', 'Labels, separated by commas')"
			@update:modelValue="setField('labels', labelsFrom($event))" />
	</div>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { NcSelect, NcTextField } from '@nextcloud/vue'
import { compactCatalogue } from './schemaCatalogue.js'

/**
 * CnSchemaCatalogueTab — the catalogue description of a schema for
 * CnSchemaFormDialog: the classification, the update frequency, the
 * maintainer, the contact, the source system, a documentation link and
 * labels. Writes `schemaItem.classification` and `schemaItem.catalogue`; the
 * dialog drops an empty catalogue on save, so a schema nobody described
 * saves as before.
 */
export default {
	name: 'CnSchemaCatalogueTab',

	components: { NcSelect, NcTextField },

	props: {
		/** The schema being edited; this tab writes `classification` and `catalogue` on it. */
		schemaItem: { type: Object, required: true },
		/** Whether the dialog is saving. */
		loading: { type: Boolean, default: false },
		/**
		 * The closed vocabularies the app accepts.
		 *
		 * @type {{classifications: Array<{id: string, label: string}>, updateFrequencies: Array<{id: string, label: string}>}}
		 */
		vocabulary: { type: Object, required: true },
	},

	computed: {
		/** The edited schema, written in place as the dialog's other tabs do. */
		schema() {
			return this.schemaItem
		},

		catalogue() {
			return this.schemaItem.catalogue || {}
		},
	},

	methods: {
		t,

		/**
		 * The option of a vocabulary whose id is the stored value.
		 *
		 * @param {Array<object>} options The vocabulary
		 * @param {string|null} id The stored value
		 * @return {object|null}
		 */
		optionOf(options, id) {
			return (options || []).find((option) => option.id === id) || null
		},

		/**
		 * Store the chosen classification, or none.
		 *
		 * @param {object|null} option The chosen option
		 * @return {void}
		 */
		setClassification(option) {
			this.schema.classification = option ? option.id : null
		},

		/**
		 * Store one catalogue field, dropping the block when it is empty.
		 *
		 * @param {string} key The field
		 * @param {unknown} value The value
		 * @return {void}
		 */
		setField(key, value) {
			this.schema.catalogue = compactCatalogue({ ...this.catalogue, [key]: value })
		},

		/**
		 * Store one field of the maintainer or the contact.
		 *
		 * @param {string} part `maintainer` or `contact`
		 * @param {string} key The field of that part
		 * @param {string} value The value
		 * @return {void}
		 */
		setPart(part, key, value) {
			this.setField(part, { ...(this.catalogue[part] || {}), [key]: value })
		},

		/**
		 * Labels from a comma-separated text.
		 *
		 * @param {string} text The text
		 * @return {Array<string>}
		 */
		labelsFrom(text) {
			return String(text || '').split(',').map((label) => label.trim()).filter((label) => label !== '')
		},
	},
}
</script>

<style scoped>
.cn-schema-form__catalogue {
	display: flex;
	flex-direction: column;
	gap: 12px;
}

.cn-schema-form__catalogue-intro {
	color: var(--color-text-maxcontrast);
}

.cn-schema-form__catalogue-pair {
	display: grid;
	grid-template-columns: 1fr 1fr;
	gap: 12px;
}
</style>
