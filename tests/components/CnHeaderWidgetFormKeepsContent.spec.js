/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * CnHeaderWidgetForm edits its own content keys and keeps the others, so
 * editing a welcome banner's title leaves it a banner with its week line.
 *
 * @spec openspec/changes/workplace-dashboard-primitives/specs/workplace-dashboard-primitives/spec.md#requirement-greeting-header
 */

import { mount } from '@vue/test-utils'
import CnHeaderWidgetForm from '@/components/CnHeaderWidgetForm/CnHeaderWidgetForm.vue'

const BANNER = { banner: true, greeting: true, showDate: true, showWeek: true, title: 'Welcome', subtitle: '' }

describe('CnHeaderWidgetForm keeps the content it does not edit', () => {
	it('keeps banner and showWeek when the title is edited', () => {
		const wrapper = mount(CnHeaderWidgetForm, { propsData: { editingWidget: { content: BANNER } } })
		wrapper.vm.updateField('title', 'Good morning')
		const content = wrapper.emitted('update:content').at(-1)[0]
		expect(content).toMatchObject({ banner: true, showWeek: true, greeting: true, showDate: true, title: 'Good morning' })
	})

	it('still drops a greeting key the reader turns off', () => {
		const wrapper = mount(CnHeaderWidgetForm, { propsData: { editingWidget: { content: BANNER } } })
		wrapper.vm.updateField('showDate', false)
		const content = wrapper.emitted('update:content').at(-1)[0]
		expect(content.showDate).toBeUndefined()
		expect(content.banner).toBe(true)
	})

	it('adds nothing for a header without other keys', () => {
		const wrapper = mount(CnHeaderWidgetForm, { propsData: { value: { title: 'Plain' } } })
		wrapper.vm.updateField('title', 'Plain two')
		const content = wrapper.emitted('update:content').at(-1)[0]
		expect(Object.keys(content)).not.toContain('banner')
		expect(Object.keys(content)).not.toContain('showWeek')
	})
})
