<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->

<template>
	<!-- The one colour control of the widget forms: swatch, clear and the value
	     (or "Default") in one row, as Appearance draws it (#3236). The host
	     draws the label above it. -->
	<div class="cn-color-field">
		<CnColorPicker
			:value="value"
			:disabled="disabled"
			clearable
			@input="onInput($event.hex)"
			@clear="onInput('')" />
		<span class="cn-color-field__value">{{ value || t('nextcloud-vue', 'Default') }}</span>
	</div>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import CnColorPicker from './CnColorPicker.vue'

/**
 * CnColorField: a colour swatch with its clear button and the chosen value,
 * or "Default" when none. Internal to the widget forms; not a public export.
 */
export default {
	name: 'CnColorField',
	components: { CnColorPicker },
	props: {
		/** The colour as a hex string; '' for the default. */
		value: {
			type: String,
			default: '',
		},

		/** Whether the control is disabled. */
		disabled: {
			type: Boolean,
			default: false,
		},
	},

	emits: ['input'],
	methods: {
		t,

		/**
		 * Pass the chosen colour on.
		 *
		 * @param {string} hex The colour, '' for the default.
		 * @return {void}
		 */
		onInput(hex) {
			/**
			 * @event input The colour changed: its hex, or '' when cleared.
			 * @type {string}
			 */
			this.$emit('input', hex)
		},
	},
}
</script>

<style scoped>
.cn-color-field {
	display: flex;
	align-items: center;
	gap: 12px;
	min-height: 36px;
}

.cn-color-field__value {
	font-size: 13px;
	color: var(--color-text-maxcontrast);
}
</style>
