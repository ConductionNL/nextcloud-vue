<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<div class="cn-label-widget-form">
		<CnTranslatableTextField
			:modelValue="text"
			:label="t('nextcloud-vue', 'Label text')"
			:placeholder="t('nextcloud-vue', 'Label text')"
			required
			@update:modelValue="updateField('text', $event)" />

		<NcCheckboxRadioSwitch
			:modelValue="groupHeading"
			type="switch"
			data-testid="cn-label-form-group-heading"
			@update:modelValue="updateField('groupHeading', $event)">
			{{ t('nextcloud-vue', 'Heading above a group of tiles') }}
		</NcCheckboxRadioSwitch>

		<NcTextField
			v-if="!groupHeading"
			:modelValue="fontSize"
			:label="t('nextcloud-vue', 'Font size')"
			placeholder="16px"
			@update:modelValue="updateField('fontSize', $event)" />

		<label v-if="!groupHeading" class="cn-label-widget-form__color-label">
			{{ t('nextcloud-vue', 'Color') }}
			<CnColorPicker
				:value="color"
				clearable
				@input="updateField('color', $event.hex)"
				@clear="updateField('color', '')" />
		</label>

		<label v-if="!groupHeading" class="cn-label-widget-form__color-label">
			{{ t('nextcloud-vue', 'Background color') }}
			<CnColorPicker
				:value="backgroundColor"
				clearable
				@input="updateField('backgroundColor', $event.hex)"
				@clear="updateField('backgroundColor', '')" />
		</label>

		<NcSelect
			v-if="!groupHeading"
			:modelValue="fontWeight"
			:options="fontWeightOptions"
			:inputLabel="t('nextcloud-vue', 'Font weight')"
			:clearable="false"
			@update:modelValue="updateField('fontWeight', $event)" />

		<NcSelect
			v-if="!groupHeading"
			:modelValue="textAlign"
			:options="textAlignOptions"
			:inputLabel="t('nextcloud-vue', 'Alignment')"
			:clearable="false"
			@update:modelValue="updateField('textAlign', $event)" />
	</div>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { NcCheckboxRadioSwitch, NcSelect, NcTextField } from '@nextcloud/vue'
import CnColorPicker from '../CnColorPicker/CnColorPicker.vue'
import CnTranslatableTextField from '../CnTranslatableTextField/CnTranslatableTextField.vue'
import { hasWidgetText } from '../../utils/widgetText.js'

const DEFAULT_CONTENT = Object.freeze({
	text: '',
	fontSize: '16px',
	color: '',
	backgroundColor: '',
	fontWeight: 'bold',
	textAlign: 'center',
})

/**
 * CnLabelWidgetForm — the `CnAddWidgetModal` sub-form for creating or editing
 * a `label` widget placement.
 *
 * Exposes seven controls (the group heading switch hides the style ones) and a `validate()` method returning
 * `[t('nextcloud-vue', 'Label text is required')]` when text is
 * empty / whitespace. Emits `update:content` with the assembled content blob
 * on every change and exposes `assembledContent` for the modal to read on
 * submit.
 */
export default {
	name: 'CnLabelWidgetForm',

	components: {
		CnTranslatableTextField,
		NcCheckboxRadioSwitch,
		NcTextField,
		NcSelect,
		CnColorPicker,
	},

	props: {
		/**
		 * The placement being edited, or `null` in create mode. Pre-fills
		 * every control from `editingWidget.content`.
		 *
		 * @type {{content: object}|null}
		 */
		editingWidget: {
			type: Object,
			default: null,
		},

		/**
		 * Initial content values — used when not editing and the parent
		 * supplies registry defaults.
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
			text: initial.text ?? DEFAULT_CONTENT.text,
			fontSize: initial.fontSize ?? DEFAULT_CONTENT.fontSize,
			color: initial.color ?? DEFAULT_CONTENT.color,
			backgroundColor: initial.backgroundColor ?? DEFAULT_CONTENT.backgroundColor,
			fontWeight: initial.fontWeight ?? DEFAULT_CONTENT.fontWeight,
			textAlign: initial.textAlign ?? DEFAULT_CONTENT.textAlign,
			groupHeading: initial.groupHeading === true,
		}
	},

	computed: {
		/** Font-weight select options. */
		fontWeightOptions() {
			return ['normal', 'bold', '600', '700', '800']
		},

		/** Text-alignment select options. */
		textAlignOptions() {
			return ['left', 'center', 'right']
		},

		/** The full content blob assembled from the current field values. */
		assembledContent() {
			return {
				text: this.text,
				fontSize: this.fontSize,
				color: this.color,
				backgroundColor: this.backgroundColor,
				fontWeight: this.fontWeight,
				textAlign: this.textAlign,
				groupHeading: this.groupHeading,
			}
		},
	},

	methods: {
		t,

		/**
		 * Set a field and notify the parent via `update:content`.
		 *
		 * @param {string} field one of: text, fontSize, color, backgroundColor, fontWeight, textAlign, groupHeading.
		 * @param {string} value the new value.
		 * @return {void}
		 */
		updateField(field, value) {
			this[field] = value
			this.$emit('update:content', this.assembledContent)
		},

		/**
		 * Validate the form; an empty array means valid.
		 *
		 * @return {string[]} the validation errors.
		 */
		validate() {
			if (!hasWidgetText(this.text)) {
				return [t('nextcloud-vue', 'Label text is required')]
			}
			return []
		},
	},
}
</script>

<style scoped>
.cn-label-widget-form {
	display: flex;
	flex-direction: column;
	gap: 12px;
}

.cn-label-widget-form__color-label {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 12px;
	font-size: 14px;
}

.cn-label-widget-form__color {
	width: 48px;
	height: 32px;
	padding: 0;
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius);
	cursor: pointer;
	background: transparent;
}
</style>
