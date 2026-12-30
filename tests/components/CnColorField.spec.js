/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnColorField: swatch, clear and value in one row; the divider form uses it (#3236).
 */

import { mount } from '@vue/test-utils'
import CnColorField from '@/components/CnColorPicker/CnColorField.vue'
import CnDividerWidgetForm from '@/components/CnDividerWidgetForm/CnDividerWidgetForm.vue'

describe('CnColorField', () => {
	it('shows "Default" without a colour and the value with one', async () => {
		const wrapper = mount(CnColorField, { propsData: { value: '' } })
		expect(wrapper.find('.cn-color-field__value').text()).toBe('Default')
		await wrapper.setProps({ value: '#336699' })
		expect(wrapper.find('.cn-color-field__value').text()).toBe('#336699')
	})

	it('emits the hex of a pick and \'\' on clear', async () => {
		const wrapper = mount(CnColorField, { propsData: { value: '#336699' } })
		const picker = wrapper.findComponent({ name: 'CnColorPicker' })
		picker.vm.$emit('input', { hex: '#112233' })
		picker.vm.$emit('clear')
		expect(wrapper.emitted('input')).toEqual([['#112233'], ['']])
	})

	it('is the divider form\'s line colour, with its label above', () => {
		const wrapper = mount(CnDividerWidgetForm, { propsData: { editingWidget: { content: { style: 'line' } } } })
		const field = wrapper.find('[data-testid="cn-divider-widget-form-line-color"]')
		expect(field.find('.cn-divider-widget-form__color-label').text()).toBe('Line color')
		expect(field.findComponent(CnColorField).exists()).toBe(true)
	})
})
