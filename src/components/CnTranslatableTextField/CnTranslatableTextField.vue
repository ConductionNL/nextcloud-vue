<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<div
		class="cn-translatable-text-field"
		:class="as === 'input' ? null : $attrs.class"
		:style="as === 'input' ? null : $attrs.style"
		:data-language="activeLanguage || null">
		<NcTextField
			v-if="as === 'text'"
			:modelValue="shownText"
			:label="label"
			:placeholder="shownPlaceholder"
			data-testid="cn-translatable-text-field-input"
			v-bind="fieldAttrs"
			@update:modelValue="onInput" />
		<input
			v-else-if="as === 'input'"
			type="text"
			:value="shownText"
			:placeholder="shownPlaceholder"
			:aria-label="label || null"
			data-testid="cn-translatable-text-field-input"
			v-bind="fieldAttrs"
			@input="onInput($event.target.value)">
		<div v-else class="cn-translatable-text-field__field">
			<span v-if="label" :id="labelId" class="cn-translatable-text-field__label">{{ label }}</span>
			<CnMarkdownEditor
				v-if="as === 'markdown'"
				:value="shownText"
				mode="edit"
				:rows="rows"
				hideModeSwitch
				:aria-label="label"
				:placeholder="shownPlaceholder"
				data-testid="cn-translatable-text-field-input"
				v-bind="fieldAttrs"
				@input="onInput" />
			<textarea
				v-else
				:value="shownText"
				:placeholder="shownPlaceholder"
				:rows="rows"
				:aria-labelledby="label ? labelId : null"
				class="cn-translatable-text-field__textarea"
				data-testid="cn-translatable-text-field-input"
				v-bind="fieldAttrs"
				@input="onInput($event.target.value)" />
		</div>
		<p
			v-if="hint"
			class="cn-translatable-text-field__hint"
			:class="{ 'cn-translatable-text-field__hint--empty': hintIsEmptyNote }"
			data-testid="cn-translatable-text-field-hint">
			<InformationOutline v-if="hintIsEmptyNote" :size="14" aria-hidden="true" />
			<Check
				v-else
				:size="14"
				class="cn-translatable-text-field__hint-check"
				aria-hidden="true" />
			<span>{{ hint }}</span>
		</p>
	</div>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { NcTextField } from '@nextcloud/vue'
import Check from 'vue-material-design-icons/Check.vue'
import InformationOutline from 'vue-material-design-icons/InformationOutline.vue'
import CnMarkdownEditor from '../CnMarkdownEditor/CnMarkdownEditor.vue'
import {
	baseLanguage,
	isLanguageMap,
	setWidgetText,
	WIDGET_TEXT_LANGUAGE,
	widgetLanguageName,
	widgetTextIn,
} from '../../utils/widgetText.js'

let labelIdCounter = 0

/**
 * CnTranslatableTextField — the one input for a translatable widget text in a
 * hand-written widget form.
 *
 * Takes the value as a plain string or a language map, edits the language the
 * widget window has active (inject `cnWidgetTextLanguage`), shows the primary
 * text or the "still empty" note under it, and emits the whole value back: a
 * map once a second language holds text, a plain string otherwise. Outside a
 * window that provides a language it is a plain field.
 *
 * ```vue
 * <CnTranslatableTextField :modelValue="title" :label="t('app', 'Title')" @update:modelValue="title = $event" />
 * ```
 *
 * @spec openspec/changes/translatable-widget-text-fields/specs/translatable-widget-text-fields/spec.md#requirement-one-input-for-a-translatable-text-in-a-hand-written-form-req-twt-004
 */
export default {
	name: 'CnTranslatableTextField',

	components: {
		NcTextField,
		CnMarkdownEditor,
		Check,
		InformationOutline,
	},

	inject: {
		cnWidgetTextLanguage: { from: WIDGET_TEXT_LANGUAGE, default: null },
	},

	inheritAttrs: false,

	props: {
		/**
		 * The value: a plain string or a language map.
		 *
		 * @type {string|object|null}
		 */
		modelValue: {
			type: [String, Object],
			default: '',
		},

		/** The field label. */
		label: {
			type: String,
			default: '',
		},

		/** The placeholder. */
		placeholder: {
			type: String,
			default: '',
		},

		/**
		 * The look: `text` (NcTextField), `textarea`, `markdown` (CnMarkdownEditor)
		 * or `input`, a bare text input named by `label` for a compact row; its
		 * class and style go to the input.
		 *
		 * @type {'text'|'textarea'|'markdown'|'input'}
		 */
		as: {
			type: String,
			default: 'text',
			validator: (value) => ['text', 'textarea', 'markdown', 'input'].includes(value),
		},

		/** Rows of a textarea or markdown editor. */
		rows: {
			type: Number,
			default: 4,
		},
	},

	emits: [
		/** The whole value changed: a plain string or a language map. */
		'update:modelValue',
	],

	data() {
		return {
			labelId: `cn-translatable-text-field-label-${++labelIdCounter}`,
		}
	},

	computed: {
		/**
		 * Attributes for the input itself (helperText, error, required, a
		 * test id); class and style stay on the field's root.
		 *
		 * @return {object}
		 */
		fieldAttrs() {
			if (this.as === 'input') {
				return this.$attrs
			}
			const { class: _class, style: _style, ...rest } = this.$attrs
			return rest
		},

		/**
		 * The window's language state, unwrapped from a ref.
		 *
		 * @return {{active: string, primary: string}|null}
		 */
		textLanguage() {
			const provided = this.cnWidgetTextLanguage
			const value = provided && typeof provided === 'object' && 'value' in provided ? provided.value : provided
			return value && typeof value === 'object' ? value : null
		},

		/** @return {string} The base code of the primary language, or ''. */
		primaryLanguage() {
			return baseLanguage(this.textLanguage?.primary)
		},

		/**
		 * The language edited: the window's active one, else the first entry
		 * of a map the field was given outside a window.
		 *
		 * @return {string}
		 */
		activeLanguage() {
			const active = baseLanguage(this.textLanguage?.active)
			if (active !== '') {
				return active
			}
			if (this.primaryLanguage !== '') {
				return this.primaryLanguage
			}
			if (isLanguageMap(this.modelValue)) {
				const first = Object.keys(this.modelValue).find((key) => typeof this.modelValue[key] === 'string' && this.modelValue[key] !== '')
				return baseLanguage(first)
			}
			return ''
		},

		/** @return {string} The text of the active language. */
		shownText() {
			return widgetTextIn(this.modelValue, this.activeLanguage, this.primaryLanguage || this.activeLanguage)
		},

		/** @return {boolean} Whether a language other than the primary is edited. */
		editingOtherLanguage() {
			return this.primaryLanguage !== '' && this.activeLanguage !== '' && this.activeLanguage !== this.primaryLanguage
		},

		/** @return {string} The primary language's text of this field. */
		primaryText() {
			return widgetTextIn(this.modelValue, this.primaryLanguage, this.primaryLanguage)
		},

		/**
		 * The placeholder: in another language than the primary, an empty
		 * field shows the primary text it falls back to.
		 *
		 * @return {string}
		 */
		shownPlaceholder() {
			if (this.editingOtherLanguage && this.primaryText !== '') {
				return t('nextcloud-vue', '{language}: {text}', { language: widgetLanguageName(this.primaryLanguage), text: this.primaryText })
			}
			return this.placeholder
		},

		/** @return {boolean} Whether the hint is the "still empty" note. */
		hintIsEmptyNote() {
			return this.editingOtherLanguage && this.shownText === ''
		},

		/**
		 * The line under the field while another language than the primary is
		 * edited: the primary text, or the note that readers see it.
		 *
		 * @return {string}
		 */
		hint() {
			if (!this.editingOtherLanguage) {
				return ''
			}
			const primaryName = widgetLanguageName(this.primaryLanguage)
			if (this.shownText === '') {
				return t('nextcloud-vue', 'Still empty: {language} readers see the {primary} text', {
					language: widgetLanguageName(this.activeLanguage),
					primary: primaryName,
				})
			}
			return this.primaryText === '' ? '' : t('nextcloud-vue', '{language}: {text}', { language: primaryName, text: this.primaryText })
		},
	},

	methods: {
		t,

		/**
		 * Write the typed text into the active language and emit the value.
		 *
		 * @param {string} text The typed text.
		 * @return {void}
		 */
		onInput(text) {
			const next = typeof text === 'string' ? text : String(text ?? '')
			this.$emit('update:modelValue', setWidgetText(this.modelValue, this.activeLanguage, this.primaryLanguage || this.activeLanguage, next))
		},
	},
}
</script>

<style scoped>
.cn-translatable-text-field {
	display: flex;
	flex-direction: column;
	gap: 4px;
}

.cn-translatable-text-field__field {
	display: flex;
	flex-direction: column;
	gap: 4px;
}

.cn-translatable-text-field__label {
	font-size: 14px;
	font-weight: 500;
}

.cn-translatable-text-field__textarea {
	width: 100%;
	padding: 8px 12px;
	border: 2px solid var(--color-border-maxcontrast);
	border-radius: var(--border-radius-large);
	background: var(--color-main-background);
	color: var(--color-main-text);
	font: inherit;
	resize: vertical;
}

.cn-translatable-text-field__hint {
	display: flex;
	align-items: center;
	gap: 6px;
	margin: 0;
	color: var(--color-text-maxcontrast);
	font-size: 13px;
}

.cn-translatable-text-field__hint-check {
	color: var(--color-success-text, var(--color-success));
}
</style>
