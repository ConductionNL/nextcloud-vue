/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnWeekStripWidgetForm (#3222): the Date field offers the schema's date and
 * date-time properties only, and every property when the schema gives no formats.
 */

import { flushPromises, shallowMount } from '@vue/test-utils'
import CnWeekStripWidgetForm from '@/components/CnWeekStripWidgetForm/CnWeekStripWidgetForm.vue'
import { fetchSchemaPropertyDetails } from '@/utils/fetchSchemaProperties.js'

jest.mock('@/utils/fetchSchemaProperties.js', () => ({ fetchSchemaPropertyDetails: jest.fn() }))

const content = { source: { register: 'r', schema: 's' } }

describe('CnWeekStripWidgetForm Date field (#3222)', () => {
	it('offers only date and date-time properties', async () => {
		fetchSchemaPropertyDetails.mockResolvedValueOnce([
			{ key: 'title', title: 'Title', type: 'string', format: null },
			{ key: 'closeDate', title: 'Close date', type: 'string', format: 'date' },
			{ key: 'createdAt', title: 'Created', type: 'string', format: 'date-time' },
			{ key: 'amount', title: 'Amount', type: 'number', format: null },
		])
		const wrapper = shallowMount(CnWeekStripWidgetForm, { propsData: { editingWidget: { content } } })
		await flushPromises()
		expect(wrapper.vm.availableFields).toEqual(['title', 'closeDate', 'createdAt', 'amount'])
		expect(wrapper.vm.dateFields).toEqual(['closeDate', 'createdAt'])
	})

	it('offers every property when the schema gives no types or formats', async () => {
		fetchSchemaPropertyDetails.mockResolvedValueOnce([
			{ key: 'title', title: 'title', type: null, format: null },
			{ key: 'closeDate', title: 'closeDate', type: null, format: null },
		])
		const wrapper = shallowMount(CnWeekStripWidgetForm, { propsData: { editingWidget: { content } } })
		await flushPromises()
		expect(wrapper.vm.dateFields).toEqual(['title', 'closeDate'])
	})
})
