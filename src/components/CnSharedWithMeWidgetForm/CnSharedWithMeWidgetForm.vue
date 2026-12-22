<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<div class="cn-shared-with-me-widget-form">
		<NcTextField
			:modelValue="String(limit)"
			type="number"
			:label="t('nextcloud-vue', 'Rows to show')"
			@update:modelValue="updateField('limit', Number($event) || DEFAULT_CONTENT.limit)" />
		<CnTranslatableTextField
			:modelValue="emptyText"
			:label="t('nextcloud-vue', 'Text when nothing is shared')"
			@update:modelValue="updateField('emptyText', $event)" />
	</div>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { NcTextField } from '@nextcloud/vue'
import CnTranslatableTextField from '../CnTranslatableTextField/CnTranslatableTextField.vue'

const DEFAULT_CONTENT = Object.freeze({ limit: 5, emptyText: '', objectUrl: '' })

/**
 * CnSharedWithMeWidgetForm — the `CnAddWidgetModal` sub-form for a
 * `shared-with-me` placement: how many rows to show and the line drawn when
 * nothing is shared. The list itself needs no configuration, so the form is
 * always valid.
 */
export default {
	name: 'CnSharedWithMeWidgetForm',

	components: { CnTranslatableTextField, NcTextField },

	props: {
		/**
		 * The placement being edited, or `null` in create mode.
		 *
		 * @type {{content: object}|null}
		 */
		editingWidget: {
			type: Object,
			default: null,
		},

		/**
		 * Initial content values when not editing.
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
			DEFAULT_CONTENT,
			limit: initial.limit ?? DEFAULT_CONTENT.limit,
			emptyText: initial.emptyText ?? DEFAULT_CONTENT.emptyText,
			objectUrl: initial.objectUrl ?? DEFAULT_CONTENT.objectUrl,
		}
	},

	computed: {
		/** The full content blob assembled from the current field values. */
		assembledContent() {
			return { limit: this.limit, emptyText: this.emptyText, objectUrl: this.objectUrl }
		},
	},

	methods: {
		t,

		/**
		 * Set a field and notify the parent via `update:content`.
		 *
		 * @param {string} field One of: limit, emptyText.
		 * @param {string|number} value The new value.
		 * @return {void}
		 */
		updateField(field, value) {
			this[field] = value
			this.$emit('update:content', this.assembledContent)
		},

		/**
		 * Validate the form; the list needs no configuration, so it is always valid.
		 *
		 * @return {string[]} The validation errors (always empty).
		 */
		validate() {
			return []
		},
	},
}
</script>

<style scoped>
.cn-shared-with-me-widget-form {
	display: flex;
	flex-direction: column;
	gap: 12px;
}
</style>
