/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnCountdownWidgetForm exposes validate() so CnAddWidgetModal can enable Save,
 * and reads the config the modal hands it (`value`, `editingWidget`).
 *
 * @spec openspec/changes/widget-config-dialog-board/specs/widget-config-dialog-board/spec.md
 */

import { mount } from '@vue/test-utils'
import CnCountdownWidgetForm from '../../src/components/CnCountdownWidgetForm/CnCountdownWidgetForm.vue'

describe('CnCountdownWidgetForm validate()', () => {
	it('asks for the date property when none is set', () => {
		const wrapper = mount(CnCountdownWidgetForm)
		expect(wrapper.vm.validate()).toEqual(['Enter the date property to count down to.'])
	})

	it('passes once a date property is set', () => {
		const wrapper = mount(CnCountdownWidgetForm, { props: { content: { field: 'deadline' } } })
		expect(wrapper.vm.validate()).toEqual([])
	})

	it('treats a blank date property as missing', () => {
		const wrapper = mount(CnCountdownWidgetForm, { props: { content: { field: '   ' } } })
		expect(wrapper.vm.validate()).toHaveLength(1)
	})

	it('reads the modal\'s value and the edited placement', () => {
		expect(mount(CnCountdownWidgetForm, { props: { value: { field: 'due' } } }).vm.validate()).toEqual([])
		const edit = mount(CnCountdownWidgetForm, { props: { editingWidget: { type: 'countdown', content: { field: 'due', label: 'Due' } } } })
		expect(edit.vm.draft.label).toBe('Due')
	})

	it('keeps earlier edits when the next field changes', () => {
		const wrapper = mount(CnCountdownWidgetForm)
		wrapper.vm.updateField('field', 'deadline')
		wrapper.vm.updateField('label', 'Time left')
		const last = wrapper.emitted('update:content').at(-1)[0]
		expect(last).toMatchObject({ field: 'deadline', label: 'Time left' })
		expect(wrapper.vm.validate()).toEqual([])
	})
})
