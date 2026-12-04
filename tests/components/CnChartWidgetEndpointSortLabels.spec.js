/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * `endpointSource.sort` and `endpointSource.labels` order and rename the items
 * of an array endpoint answer; `barNorm.mark: false` keeps the norm colouring
 * without the mark on each track.
 *
 * @spec openspec/changes/chart-endpoint-sort-labels/specs/chart-endpoint-sort-labels/spec.md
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

const answer = [
	{ title: 'Inschrijving buitenlandse rechtspersoon', days: 6.5 },
	{ title: 'Inschrijving eenmanszaak', days: 1.2 },
	{ title: 'UBO-opgave', days: 4.1 },
]
const base = { url: '/apps/x/metrics', labelsPath: 'title', series: [{ name: 'days', path: 'days' }] }

async function chart(endpointSource, extra = {}) {
	axios.get.mockResolvedValue({ data: answer })
	const wrapper = mount(CnChartWidget, { propsData: { type: 'bar-list', endpointSource, ...extra }, provide: { cnWorkspaceContext: {} } })
	await flush()
	await wrapper.vm.$nextTick()
	return wrapper
}

describe('CnChartWidget endpoint sort and labels', () => {
	beforeEach(() => {
		axios.get.mockReset()
		invalidateEndpointSourceCache()
	})

	it('keeps the answer order by default', async () => {
		const wrapper = await chart(base)
		expect(wrapper.vm.endpointChartData.series[0].data).toEqual([6.5, 1.2, 4.1])
	})

	it('sorts the items ascending by the first series', async () => {
		const wrapper = await chart({ ...base, sort: 'asc' })
		expect(wrapper.vm.endpointChartData.series[0].data).toEqual([1.2, 4.1, 6.5])
		expect(wrapper.vm.endpointChartData.categories).toEqual(['Inschrijving eenmanszaak', 'UBO-opgave', 'Inschrijving buitenlandse rechtspersoon'])
	})

	it('sorts the items descending', async () => {
		const wrapper = await chart({ ...base, sort: 'desc' })
		expect(wrapper.vm.endpointChartData.series[0].data).toEqual([6.5, 4.1, 1.2])
	})

	it('shows a mapped label and keeps an unmapped one', async () => {
		const wrapper = await chart({ ...base, labels: { 'Inschrijving buitenlandse rechtspersoon': 'Buitenlandse rechtspersoon' } })
		expect(wrapper.vm.endpointChartData.categories).toEqual(['Buitenlandse rechtspersoon', 'Inschrijving eenmanszaak', 'UBO-opgave'])
	})

	it('draws no norm mark with mark false but still colours rows past the norm', async () => {
		const wrapper = await chart(base, { barNorm: { value: 5, mark: false } })
		expect(wrapper.find('[data-testid="cn-chart-widget-bar-norm"]').exists()).toBe(false)
		expect(wrapper.findAll('[data-over-norm="true"]')).toHaveLength(1)
	})

	it('draws the norm mark by default', async () => {
		const wrapper = await chart(base, { barNorm: { value: 5 } })
		expect(wrapper.findAll('[data-testid="cn-chart-widget-bar-norm"]')).toHaveLength(3)
	})
})
