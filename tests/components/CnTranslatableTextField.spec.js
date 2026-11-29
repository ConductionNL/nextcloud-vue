/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * @spec openspec/changes/translatable-widget-text-fields/specs/translatable-widget-text-fields/spec.md#requirement-one-input-for-a-translatable-text-in-a-hand-written-form-req-twt-004
 */
import { mount } from '@vue/test-utils'
import { computed } from 'vue'
import CnTranslatableTextField from '../../src/components/CnTranslatableTextField/CnTranslatableTextField.vue'
import { WIDGET_TEXT_LANGUAGE } from '../../src/utils/widgetText.js'

/**
 * Mount the field, inside a window language when one is given.
 *
 * @param {object} props The field props.
 * @param {object|null} language The provided `{ active, primary, available }`.
 * @return {object} The wrapper.
 */
function mountField(props, language = null) {
	return mount(CnTranslatableTextField, {
		props: { as: 'textarea', label: 'Title', ...props },
		global: language ? { provide: { [WIDGET_TEXT_LANGUAGE]: computed(() => language) } } : {},
	})
}

describe('CnTranslatableTextField', () => {
	it('emits a plain string outside a window', async () => {
		const wrapper = mountField({ modelValue: '' })
		await wrapper.find('textarea').setValue('Welkom')
		expect(wrapper.emitted('update:modelValue').at(-1)).toEqual(['Welkom'])
		expect(wrapper.find('[data-testid="cn-translatable-text-field-hint"]').exists()).toBe(false)
	})

	it('emits a map once a second language is written', async () => {
		const wrapper = mountField({ modelValue: 'Welkom' }, { active: 'en', primary: 'nl', available: ['nl', 'en'] })
		expect(wrapper.find('textarea').element.value).toBe('')
		await wrapper.find('textarea').setValue('Welcome')
		expect(wrapper.emitted('update:modelValue').at(-1)).toEqual([{ nl: 'Welkom', en: 'Welcome' }])
	})

	it('shows the still empty note when the active language has no text', () => {
		const wrapper = mountField({ modelValue: 'minuten' }, { active: 'en', primary: 'nl', available: ['nl', 'en'] })
		const hint = wrapper.find('[data-testid="cn-translatable-text-field-hint"]')
		expect(hint.text()).toContain('Still empty')
		expect(wrapper.find('textarea').attributes('placeholder')).toContain('minuten')
	})

	it('shows the primary text under a filled field', () => {
		const wrapper = mountField({ modelValue: { nl: 'Wachttijd KCC', en: 'KCC waiting time' } }, { active: 'en', primary: 'nl', available: ['nl', 'en'] })
		expect(wrapper.find('textarea').element.value).toBe('KCC waiting time')
		expect(wrapper.find('[data-testid="cn-translatable-text-field-hint"]').text()).toContain('Wachttijd KCC')
	})

	it('edits the primary entry without a hint in the primary language', async () => {
		const wrapper = mountField({ modelValue: { nl: 'Welkom', en: 'Welcome' } }, { active: 'nl', primary: 'nl', available: ['nl', 'en'] })
		expect(wrapper.find('[data-testid="cn-translatable-text-field-hint"]').exists()).toBe(false)
		await wrapper.find('textarea').setValue('Hoi')
		expect(wrapper.emitted('update:modelValue').at(-1)).toEqual([{ nl: 'Hoi', en: 'Welcome' }])
	})
})

describe('CnTranslatableTextField compact input', () => {
	it('draws a bare input named by its label and passes its attributes to it', async () => {
		const wrapper = mount(CnTranslatableTextField, {
			props: { as: 'input', label: 'Label', modelValue: 'Een' },
			attrs: { class: 'row-input', 'data-testid': 'row-label' },
		})
		const input = wrapper.find('input[data-testid="row-label"]')
		expect(input.attributes('aria-label')).toBe('Label')
		expect(input.classes()).toContain('row-input')
		await input.setValue('Twee')
		expect(wrapper.emitted('update:modelValue').at(-1)).toEqual(['Twee'])
	})
})
