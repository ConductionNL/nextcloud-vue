/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A header that paints its own band keeps its text colour against a theme
 * that sets every h2 with !important (LpDemoKcc: white title on the blue band).
 */
import { mount } from '@vue/test-utils'
import CnHeaderWidget from '@/components/CnHeaderWidget/CnHeaderWidget.vue'

describe('CnHeaderWidget text colour on its own band', () => {
	it('marks the title and subtitle colour important on a coloured band', () => {
		const wrapper = mount(CnHeaderWidget, {
			propsData: { content: { title: 'Klantcontactcentrum', subtitle: 'De wachtrij', backgroundColor: '#3669a5' } },
		})
		for (const sel of ['.cn-header-widget__title', '.cn-header-widget__subtitle']) {
			const style = wrapper.find(sel).element.style
			expect(style.getPropertyValue('color')).toBe('rgb(255, 255, 255)')
			expect(style.getPropertyPriority('color')).toBe('important')
		}
	})

	it('leaves the colour of a plain header to the theme', () => {
		const wrapper = mount(CnHeaderWidget, {
			propsData: { content: { title: 'Vandaag', plain: true } },
		})
		expect(wrapper.find('.cn-header-widget__title').element.style.getPropertyPriority('color')).toBe('')
	})
})
