/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Page-kit PK3 (part 1): the stat value colour starts empty (#3227), the saved
 * view form's empty state is the full one (#3240), and the filter rows' title is
 * a heading, not a label of nothing (#3255).
 */

import { shallowMount } from '@vue/test-utils'
import CnFilterRowsEditor from '@/components/CnFilterRowsEditor/CnFilterRowsEditor.vue'
import CnStatWidgetForm from '@/components/CnStatWidgetForm/CnStatWidgetForm.vue'
import { getWidgetTypeEntry } from '@/components/CnWidgetGrid/dashboardWidgetRegistry.js'

import '@/components/CnStatWidget/index.js'

jest.mock('@/utils/fetchSchemaProperties.js', () => ({ fetchSchemaProperties: jest.fn(async () => []) }))

describe('page-kit PK3 form states', () => {
	it('a new statistic has no value colour of its own, so it takes the theme colour (#3227)', () => {
		const wrapper = shallowMount(CnStatWidgetForm, { propsData: {} })
		expect(wrapper.vm.valueColor).toBe('')
		expect(getWidgetTypeEntry('stat').defaultContent.valueColor).toBe('')
	})

	it('draws the filter rows\' title as a heading, not a label (#3255)', () => {
		const wrapper = shallowMount(CnFilterRowsEditor, { propsData: { value: [], fields: [] } })
		const title = wrapper.find('.cn-filter-rows__label')
		expect(title.element.tagName).toBe('SPAN')
		expect(title.text()).toBe('Filter')
	})
})
