/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnFlowRunsWidgetForm (#3243): pages in the reader's words, and "this record"
 * as a switch instead of a typed uuid or @objectId.
 */

import { mount } from '@vue/test-utils'
import CnFlowRunsWidgetForm from '@/components/CnFlowRunsWidgetForm/CnFlowRunsWidgetForm.vue'

describe('CnFlowRunsWidgetForm', () => {
	it('shows no route names, run ids or uuid wording', () => {
		const wrapper = mount(CnFlowRunsWidgetForm, { propsData: {} })
		for (const word of ['GraphDetail', 'RunDetail', '@objectId']) {
			expect(wrapper.findAll('input').map((input) => input.attributes('placeholder') || '')).not.toContain(word)
		}
		for (const word of ['uuid', 'route', 'run id']) {
			expect(wrapper.text()).not.toContain(word)
		}
	})

	it('binds the record this page shows with a switch, and unbinds it again', async () => {
		const wrapper = mount(CnFlowRunsWidgetForm, { propsData: {} })
		const toggle = wrapper.findComponent({ name: 'NcCheckboxRadioSwitch' })
		toggle.vm.$emit('update:modelValue', true)
		expect(wrapper.vm.subject).toBe('@objectId')
		toggle.vm.$emit('update:modelValue', false)
		expect(wrapper.vm.subject).toBe('')
	})

	it('keeps a subject a manifest set, shown as on', () => {
		const wrapper = mount(CnFlowRunsWidgetForm, { propsData: { editingWidget: { content: { subject: 'b1c2' } } } })
		expect(wrapper.vm.subject).toBe('b1c2')
		expect(wrapper.find('[data-testid="cn-flow-runs-form-this-record"]').attributes('modelvalue')).toBe('true')
	})
})
