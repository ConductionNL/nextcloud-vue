/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * CnChartWidget `dataSource.bucket.seriesField`: one /timeseries read per
 * distinct value of a field (values from /grouped), drawn as one line each on
 * one shared axis. A bucket without it draws the single series it always did.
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

/* Below the mocks on purpose: the widget lazily imports axios/router. */
import axios from '@nextcloud/axios'
import { shallowMount } from '@vue/test-utils'
import CnChartWidget from '../../src/components/CnChartWidget/CnChartWidget.vue'

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

const RANGE = { from: '2026-12-30T00:00:00Z', to: '2026-12-30T23:59:59Z' }

const usage = {
	register: 'hydra',
	schema: 'usage-snapshot',
	bucket: { field: 'measuredAt', interval: 'hour', metric: 'avg', metricField: 'weekPercent', staticRange: RANGE },
}

/**
 * Answer /grouped with the account values and /timeseries by the account filter.
 *
 * @param {object} perAccount The groups of each account.
 * @return {void}
 */
function answer(perAccount) {
	axios.get.mockImplementation((url, { params }) => {
		if (url.endsWith('/grouped')) {
			return Promise.resolve({ data: { groups: Object.keys(perAccount).map((key) => ({ key, value: 1 })) } })
		}
		return Promise.resolve({ data: { groups: perAccount[params['filter[account]']] || [] } })
	})
}

describe('CnChartWidget — bucket.seriesField', () => {
	beforeEach(() => {
		axios.get.mockReset()
	})

	it('draws one line per distinct value, a gap where a value has no bucket', async () => {
		answer({
			cc: [{ key: '2026-12-30T10', value: 4 }, { key: '2026-12-30T12', value: 6 }],
			bb: [{ key: '2026-12-30T11', value: 5 }],
		})
		const wrapper = shallowMount(CnChartWidget, {
			propsData: { type: 'line', dataSource: { ...usage, bucket: { ...usage.bucket, seriesField: 'account' } } },
		})
		await flush()

		// One /grouped read for the values, then one /timeseries read each.
		expect(axios.get).toHaveBeenCalledTimes(3)
		expect(wrapper.vm.bucketData.series).toEqual([
			{ name: 'cc', data: [4, null, 6] },
			{ name: 'bb', data: [null, 5, null] },
		])
		expect(wrapper.vm.bucketData.labels).toHaveLength(3)
	})

	it('without seriesField draws exactly one series from one request', async () => {
		answer({ cc: [{ key: '2026-12-30T10', value: 4 }] })
		axios.get.mockImplementation(() => Promise.resolve({ data: { groups: [{ key: '2026-12-30T10', value: 4 }] } }))
		const wrapper = shallowMount(CnChartWidget, { propsData: { type: 'line', dataSource: usage } })
		await flush()

		expect(axios.get).toHaveBeenCalledTimes(1)
		expect(wrapper.vm.bucketData.series).toEqual([{ name: 'weekPercent', data: [4] }])
	})

	it('draws one line per named field with seriesFields', async () => {
		axios.get.mockImplementation((url, { params }) => Promise.resolve({
			data: { groups: [{ key: '2026-12-30T10', value: params.metricField === 'prsOpen' ? 7 : 3 }] },
		}))
		const wrapper = shallowMount(CnChartWidget, {
			propsData: {
				type: 'line',
				dataSource: { ...usage, bucket: { ...usage.bucket, metricField: undefined, seriesFields: ['prsOpen', 'prsApproved'] } },
			},
		})
		await flush()

		expect(axios.get).toHaveBeenCalledTimes(2)
		expect(wrapper.vm.bucketData.series).toEqual([
			{ name: 'prsOpen', data: [7] },
			{ name: 'prsApproved', data: [3] },
		])
	})
})
