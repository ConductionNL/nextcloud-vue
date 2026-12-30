<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->
<template>
	<div class="cn-markdown-widget-form">
		<CnTranslatableTextField
			:modelValue="markdown"
			as="textarea"
			:rows="10"
			:label="t('nextcloud-vue', 'Markdown')"
			class="cn-markdown-widget-form__text"
			@update:modelValue="markdown = $event; emitContent()" />
	</div>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import CnTranslatableTextField from '../CnTranslatableTextField/CnTranslatableTextField.vue'
import { asWidgetText, hasWidgetText } from '../../utils/widgetText.js'

let uid = 0

/**
 * CnMarkdownWidgetForm — the config sub-form for a `markdown` widget: one
 * labelled text area. Emits `update:content` with `{ markdown }` on every
 * change; `validate()` requires some text.
 */
export default {
	name: 'CnMarkdownWidgetForm',

	components: {
		CnTranslatableTextField,
	},

	props: {
		/**
		 * The placement being edited (pre-fills from `editingWidget.content`), or `null` in create mode.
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
			default: () => ({}),
		},
	},

	emits: [
		/**
		 * Emitted with the assembled content blob on every change.
		 *
		 * @event update:content
		 * @type {{markdown: string}}
		 */
		'update:content',
	],

	data() {
		uid += 1
		const initial = (this.editingWidget && this.editingWidget.content) || this.value || {}
		return { markdown: asWidgetText(initial.markdown), inputId: `cn-markdown-widget-form-${uid}` }
	},

	methods: {
		t,

		/** Emit the assembled blob. */
		emitContent() {
			this.$emit('update:content', { markdown: this.markdown })
		},

		/**
		 * Validate the form; an empty array means valid.
		 *
		 * @return {string[]} The validation errors.
		 */
		validate() {
			return hasWidgetText(this.markdown) ? [] : [t('nextcloud-vue', 'Write some text')]
		},
	},
}
</script>

<style scoped>
.cn-markdown-widget-form {
	display: flex;
	flex-direction: column;
	gap: 6px;
}

.cn-markdown-widget-form__text {
	width: 100%;
	resize: vertical;
}

/* Monospace for what is typed only; the field's label keeps the form's label style (#3241). */
.cn-markdown-widget-form__text :deep(textarea) {
	font-family: monospace;
}
</style>
