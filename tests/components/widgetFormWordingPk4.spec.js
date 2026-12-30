/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Page-kit PK4: dropdowns say words, not stored values (#3221); the banner form
 * speaks the reader's language and shows its condition note only with a condition (#3235).
 */

import { mount } from '@vue/test-utils'
import CnBannerWidgetForm from '@/components/CnBannerWidgetForm/CnBannerWidgetForm.vue'
import { widgetOptionLabel } from '@/utils/widgetOptionLabels.js'

describe('page-kit PK4 wording', () => {
	it('labels the stored option values and leaves unknown ones as they are', () => {
		expect(widgetOptionLabel('avg')).toBe('Average')
		expect(widgetOptionLabel('desc')).toBe('Highest first')
		expect(widgetOptionLabel('donut')).toBe('Donut')
		expect(widgetOptionLabel('static')).toBe('A fixed number')
		expect(widgetOptionLabel('something-else')).toBe('something-else')
	})

	it('shows the banner condition note only for a banner with a condition', () => {
		const plain = mount(CnBannerWidgetForm, { propsData: { editingWidget: { content: { text: 'Hi' } } } })
		expect(plain.find('[data-testid="cn-banner-form-condition-note"]').exists()).toBe(false)
		expect(plain.text()).not.toContain('visibleWhen')
		const conditional = mount(CnBannerWidgetForm, { propsData: { editingWidget: { content: { text: 'Hi', visibleWhen: { field: 'x' } } } } })
		expect(conditional.find('[data-testid="cn-banner-form-condition-note"]').exists()).toBe(true)
	})
})

describe('page-kit PK4 wording, part 2', () => {
	it('labels the colour variants as the stat form does', () => {
		expect(widgetOptionLabel('default')).toBe('Neutral')
		expect(widgetOptionLabel('info')).toBe('Information')
	})
})
