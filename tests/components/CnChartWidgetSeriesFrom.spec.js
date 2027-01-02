/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * A chart whose `endpointSource.seriesFrom` names an array of `{ name, data }`
 * in the answer draws as many series as the answer holds, against `labelsPath`.
 *
 * @spec openspec/changes/chart-series-from-endpoint/specs/chart-widget/spec.md#requirement-a-chart-takes-its-series-from-the-endpoint-answer
 */
jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn() },
}))
jest.mock('@nextcloud/router', () => ({
	__esModule: true,
	generateUrl: jest.fn((p) => `/nc${p}`),
}))

import axios from '@nextcloud/axios'
import { mount } from '@vue/test-utils'
import CnChartWidget from '../../src/components/CnChartWidget/CnChartWidget.vue'
import { invalidateEndpointSourceCache } from '../../src/composables/useEndpointSource.js'

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

/**
 * Mount a bar chart on an endpoint and let it read.
 *
 * @param {object} answer The endpoint's answer.
 * @param {object} [extra] Extra endpointSource keys.
 * @return {Promise<object>} The chart's mapped data.
 */
async function chartData(answer, extra = {}) {
	axios.get.mockResolvedValue({ data: answer })
	const w = mount(CnChartWidget, {
		props: { type: 'bar', endpointSource: { url: '/apps/x/api/flow', labelsPath: 'weeks', seriesFrom: 'columns', ...extra } },
		global: { provide: { cnWorkspaceContext: {} } },
	})
	await flush()
	await flush()
	return w.vm.endpointChartData
}

describe('CnChartWidget seriesFrom', () => {
	beforeEach(() => {
		invalidateEndpointSourceCache()
		axios.get.mockReset()
	})

	it('draws one series per entry of the answer, with its name and values', async () => {
		const data = await chartData({
			weeks: ['W1', 'W2'],
			columns: [{ name: 'Todo', data: [5, 3] }, { name: 'Doing', data: [2, 4] }, { name: 'Done', data: [1, 9] }],
		})
		expect(data.categories).toEqual(['W1', 'W2'])
		expect(data.series).toEqual([
			{ name: 'Todo', data: [5, 3] },
			{ name: 'Doing', data: [2, 4] },
			{ name: 'Done', data: [1, 9] },
		])
	})

	it('follows the number of series the answer holds after a reload', async () => {
		const data = await chartData({ weeks: ['W1'], columns: [{ name: 'Todo', data: [5] }, { name: 'Done', data: [1] }] })
		expect(data.series.map((s) => s.name)).toEqual(['Todo', 'Done'])
		invalidateEndpointSourceCache()
		const fewer = await chartData({ weeks: ['W1'], columns: [{ name: 'Only', data: [7] }] })
		expect(fewer.series).toEqual([{ name: 'Only', data: [7] }])
	})

	it('reads seriesFrom below responsePath and draws nothing when the path is missing', async () => {
		const below = await chartData({ board: { weeks: ['W1'], columns: [{ name: 'A', data: [1] }] } }, { responsePath: 'board' })
		expect(below.series).toEqual([{ name: 'A', data: [1] }])
		const none = await chartData({ weeks: ['W1'] })
		expect(none.series).toEqual([])
	})
})
