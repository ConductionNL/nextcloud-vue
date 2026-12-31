/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnChartWidgetForm (#3222): the Date field offers the schema's date and
 * date-time properties only, and every property when the schema gives no formats.
 */

import { flushPromises, shallowMount } from '@vue/test-utils'
import CnChartWidgetForm from '@/components/CnChartWidgetForm/CnChartWidgetForm.vue'
import { fetchSchemaPropertyDetails } from '@/utils/fetchSchemaProperties.js'

jest.mock('@/utils/fetchSchemaProperties.js', () => ({ fetchSchemaPropertyDetails: jest.fn() }))

const content = { dataSource: { register: 'r', schema: 's' } }

describe('CnChartWidgetForm Date field (#3222)', () => {
	it('offers only date and date-time properties', async () => {
		fetchSchemaPropertyDetails.mockResolvedValueOnce([
			{ key: 'title', title: 'Title', type: 'string', format: null },
			{ key: 'closeDate', title: 'Close date', type: 'string', format: 'date' },
			{ key: 'createdAt', title: 'Created', type: 'string', format: 'date-time' },
			{ key: 'amount', title: 'Amount', type: 'number', format: null },
		])
		const wrapper = shallowMount(CnChartWidgetForm, { propsData: { editingWidget: { content } } })
		await flushPromises()
		expect(wrapper.vm.availableFields).toEqual(['title', 'closeDate', 'createdAt', 'amount'])
		expect(wrapper.vm.dateFields).toEqual(['closeDate', 'createdAt'])
	})

	it('offers every property when the schema gives no types or formats', async () => {
		fetchSchemaPropertyDetails.mockResolvedValueOnce([
			{ key: 'title', title: 'title', type: null, format: null },
			{ key: 'closeDate', title: 'closeDate', type: null, format: null },
		])
		const wrapper = shallowMount(CnChartWidgetForm, { propsData: { editingWidget: { content } } })
		await flushPromises()
		expect(wrapper.vm.dateFields).toEqual(['title', 'closeDate'])
	})
})

describe('CnChartWidgetForm Series field (#5309)', () => {
	it('keeps a saved seriesField and seriesFields in the assembled bucket', async () => {
		fetchSchemaPropertyDetails.mockResolvedValueOnce([])
		const saved = {
			dataSource: {
				register: 'r',
				schema: 's',
				bucket: {
					field: 'measuredAt',
					interval: 'hour',
					metric: 'avg',
					metricField: 'weekPercent',
					seriesField: 'account',
					seriesFields: ['prsOpen', 'prsApproved'],
				},
			},
		}
		const wrapper = shallowMount(CnChartWidgetForm, { propsData: { editingWidget: { content: saved } } })
		await flushPromises()
		const bucket = wrapper.vm.assembledContent.dataSource.bucket
		expect(bucket.seriesField).toBe('account')
		expect(bucket.seriesFields).toEqual(['prsOpen', 'prsApproved'])
	})

	it('writes seriesField when picked and leaves it out when empty', async () => {
		fetchSchemaPropertyDetails.mockResolvedValueOnce([])
		const wrapper = shallowMount(CnChartWidgetForm, { propsData: { editingWidget: { content } } })
		await flushPromises()
		expect(wrapper.vm.assembledContent.dataSource.bucket.seriesField).toBeUndefined()
		wrapper.vm.updateBucket('seriesField', 'account')
		expect(wrapper.vm.assembledContent.dataSource.bucket.seriesField).toBe('account')
	})
})
