/**
 * CnHeaderWidgetForm keeps the stored content keys it has no field for, so
 * editing a header (for example a host app's welcome banner with `banner`,
 * `showWeek` and `greetingLine`) never turns it back into a plain header.
 *
 * @spec openspec/changes/workplace-dashboard-primitives/specs/workplace-dashboard-primitives/spec.md#requirement-greeting-header
 */

import { mount } from '@vue/test-utils'
import CnHeaderWidgetForm from '@/components/CnHeaderWidgetForm/CnHeaderWidgetForm.vue'

const bannerContent = {
	title: 'Welcome',
	subtitle: '',
	greeting: true,
	showDate: true,
	banner: true,
	showWeek: true,
	greetingLine: true,
	kicker: 'Today',
}

describe('CnHeaderWidgetForm keeps content it does not edit', () => {
	it('an edited title keeps banner, showWeek, greetingLine and kicker', () => {
		const wrapper = mount(CnHeaderWidgetForm, { propsData: { editingWidget: { content: bannerContent } } })
		wrapper.vm.updateField('title', 'Good morning')
		const emitted = wrapper.emitted('update:content')
		const content = emitted[emitted.length - 1][0]
		expect(content.title).toBe('Good morning')
		expect(content.banner).toBe(true)
		expect(content.showWeek).toBe(true)
		expect(content.greetingLine).toBe(true)
		expect(content.kicker).toBe('Today')
		expect(content.greeting).toBe(true)
		expect(content.showDate).toBe(true)
	})

	it('a key the form edits is still dropped when it is switched off', () => {
		const wrapper = mount(CnHeaderWidgetForm, { propsData: { editingWidget: { content: bannerContent } } })
		wrapper.vm.updateField('showDate', false)
		const content = wrapper.vm.assembledContent
		expect('showDate' in content).toBe(false)
		expect(content.banner).toBe(true)
	})

	it('the form fields win over a stored value of the same key', () => {
		const wrapper = mount(CnHeaderWidgetForm, { propsData: { editingWidget: { content: { ...bannerContent, height: 'large' } } } })
		wrapper.vm.updateField('height', 'small')
		expect(wrapper.vm.assembledContent.height).toBe('small')
	})

	it('a new header carries no extra keys', () => {
		const wrapper = mount(CnHeaderWidgetForm)
		expect(Object.keys(wrapper.vm.keptContent)).toEqual([])
		expect('banner' in wrapper.vm.assembledContent).toBe(false)
	})
})
