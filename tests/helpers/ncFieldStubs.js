/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Stubs for NcTextField and NcCheckboxRadioSwitch that draw a native input
 * and, like the real components, put the caller's attributes (data-testid,
 * min, max) on that input.
 */

export const NcTextFieldStub = {
	name: 'NcTextField',
	inheritAttrs: false,
	props: ['modelValue', 'label', 'type', 'placeholder'],
	emits: ['update:modelValue'],
	template: '<label class="nc-text-field">{{ label }}<input v-bind="$attrs" :type="type || \'text\'" :value="modelValue" :placeholder="placeholder" @input="$emit(\'update:modelValue\', $event.target.value)"></label>',
}

export const NcCheckboxRadioSwitchStub = {
	name: 'NcCheckboxRadioSwitch',
	inheritAttrs: false,
	props: ['modelValue'],
	emits: ['update:modelValue'],
	template: '<label class="nc-checkbox"><input type="checkbox" v-bind="$attrs" :checked="modelValue" @change="$emit(\'update:modelValue\', $event.target.checked)"><slot /></label>',
}
