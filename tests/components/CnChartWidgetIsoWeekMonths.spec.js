/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * A month bucket over a field that holds an ISO week: the weeks are read
 * grouped and each lands in the month of its Thursday.
 *
 * @spec openspec/changes/chart-target-fraction-and-iso-week-months/specs/chart-widget/spec.md#requirement-a-bucket-can-read-its-month-from-an-iso-week
 */

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn() },
}))
jest.mock('@nextcloud/router', () => ({
	__esModule: true,
	generateUrl: jest.fn((p, params) => {
		let out = p
		for (const [k, v] of Object.entries(params || {})) {
			out = out.replace(`{${k}}`, v)
		}
		return `/nc${out}`
	}),
}))

import axios from '@nextcloud/axios'
import { shallowMount } from '@vue/test-utils'
import CnChartWidget from '../../src/components/CnChartWidget/CnChartWidget.vue'

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

const GROUPED_URL = '/nc/apps/openregister/api/objects/aggregations/tempo/worklog/grouped'

const dataSource = {
	register: 'tempo',
	schema: 'worklog',
	filter: { tag: 'WBSO' },
	bucket: {
		field: 'weekISO',
		fieldFormat: 'isoWeek',
		interval: 'month',
		metric: 'sum',
		metricField: 'hours',
		staticRange: { from: '2026-01-01T00:00:00.000Z', to: '2026-03-31T23:59:59.999Z' },
	},
}

describe('CnChartWidget - month bucket over ISO weeks', () => {
	beforeEach(() => {
		axios.get.mockReset()
		axios.get.mockResolvedValue({
			data: {
				groups: [
					{ key: '2026-W05', value: 10 },
					{ key: '2026-W09', value: 8 },
					{ key: '2026-W10', value: 7 },
					{ key: '2026-W40', value: 99 },
					{ key: 'not a week', value: 5 },
				],
			},
		})
	})

	it('reads the weeks grouped, with the filter, instead of a date timeseries', async () => {
		shallowMount(CnChartWidget, { propsData: { dataSource } })
		await flush()

		expect(axios.get).toHaveBeenCalledTimes(1)
		expect(axios.get).toHaveBeenCalledWith(GROUPED_URL, {
			params: { groupBy: 'weekISO', metric: 'sum', field: 'hours', 'filter[tag]': 'WBSO' },
		})
	})

	it('sums the weeks into the month of their Thursday and drops the months outside the window', async () => {
		const wrapper = shallowMount(CnChartWidget, { propsData: { dataSource } })
		await flush()

		// W05 is January; W09 (23 Feb to 1 Mar) is February; W10 is March; W40 is outside the window.
		expect(wrapper.vm.bucketData.series[0].data).toEqual([10, 8, 7])
		expect(wrapper.vm.bucketData.categories).toHaveLength(3)
	})

	it('shows each month as a percentage of the target when fractionOf is set', async () => {
		const wrapper = shallowMount(CnChartWidget, {
			propsData: { dataSource: { ...dataSource, bucket: { ...dataSource.bucket, fractionOf: { target: 40 } } } },
		})
		await flush()

		// 10, 8 and 7 hours against a target of 40: 25, 20 and 17.5 percent.
		expect(wrapper.vm.bucketData.series[0].data).toEqual([25, 20, 17.5])
	})

	it('leaves the values alone when the target is 0 or missing', async () => {
		for (const fractionOf of [{ target: 0 }, {}, undefined]) {
			const wrapper = shallowMount(CnChartWidget, {
				propsData: { dataSource: { ...dataSource, bucket: { ...dataSource.bucket, fractionOf } } },
			})
			await flush()

			expect(wrapper.vm.bucketData.series[0].data).toEqual([10, 8, 7])
		}
	})
})
