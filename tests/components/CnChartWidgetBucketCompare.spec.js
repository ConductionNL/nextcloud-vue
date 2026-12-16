/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * CnChartWidget `dataSource.bucket`: further register sources in one chart
 * (`bucket.sources`) and a previous-year comparison line
 * (`bucket.compare: 'previous-year'`). Without either option the chart
 * fires one request and shows one series, as before.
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
import CnChartWidget, { bucketValuesOn, shiftYears } from '../../src/components/CnChartWidget/CnChartWidget.vue'

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

const RANGE = { from: '2026-01-01', to: '2026-03-31' }

const invoices = {
	register: 'shillinq',
	schema: 'ARInvoice',
	bucket: { field: 'invoiceDate', interval: 'month', metric: 'sum', metricField: 'netAmount', staticRange: RANGE },
}

/**
 * Answer each /timeseries request by schema and window.
 *
 * @param {object} answers Groups per `<schema>@<from>`.
 * @return {void}
 */
function answer(answers) {
	axios.get.mockImplementation((url, { params }) => {
		const schema = url.split('/').slice(-2)[0]
		return Promise.resolve({ data: { groups: answers[`${schema}@${params.from}`] || [] } })
	})
}

/**
 * Mount the chart on a data source.
 *
 * @param {object} dataSource The data source.
 * @return {object} The wrapper.
 */
function mountChart(dataSource) {
	return shallowMount(CnChartWidget, { propsData: { type: 'bar', dataSource } })
}

const THIS_YEAR = [
	{ key: '2026-01-01', value: 100 },
	{ key: '2026-02-01', value: 200 },
	{ key: '2026-03-01', value: 300 },
]

describe('CnChartWidget — bucket sources and previous-year line', () => {
	beforeEach(() => {
		axios.get.mockReset()
	})

	it('without either option fires one request and shows one series', async () => {
		answer({ 'ARInvoice@2026-01-01': THIS_YEAR })
		const wrapper = mountChart(invoices)
		await flush()

		expect(axios.get).toHaveBeenCalledTimes(1)
		expect(wrapper.vm.bucketData.series).toEqual([{ name: 'netAmount', data: [100, 200, 300] }])
		expect(wrapper.vm.mergedOptions.stroke.dashArray).toBeUndefined()
	})

	it('reads a second register source on the first source\'s months, for one stacked chart', async () => {
		answer({
			'ARInvoice@2026-01-01': THIS_YEAR,
			'Payment@2026-01-01': [{ key: '2026-03-01', value: 250 }, { key: '2026-01-01', value: 80 }],
		})
		const wrapper = mountChart({
			...invoices,
			bucket: {
				...invoices.bucket,
				name: 'Gefactureerd',
				sources: [{ name: 'Betaald', schema: 'Payment', field: 'paymentDate', metricField: 'amount' }],
			},
		})
		await flush()

		expect(axios.get).toHaveBeenCalledTimes(2)
		expect(axios.get.mock.calls[1][0]).toContain('/shillinq/Payment/timeseries')
		expect(axios.get.mock.calls[1][1].params).toMatchObject({ field: 'paymentDate', metric: 'sum', metricField: 'amount', interval: 'MONTH', from: '2026-01-01', to: '2026-03-31' })
		expect(wrapper.vm.bucketData.series).toEqual([
			{ name: 'Gefactureerd', data: [100, 200, 300] },
			{ name: 'Betaald', data: [80, 0, 250] },
		])
	})

	it('adds last year as a dashed line on this year\'s months', async () => {
		answer({
			'ARInvoice@2026-01-01': THIS_YEAR,
			'ARInvoice@2025-01-01': [{ key: '2025-01-01', value: 90 }, { key: '2025-03-01', value: 310 }],
		})
		const wrapper = mountChart({ ...invoices, bucket: { ...invoices.bucket, compare: 'previous-year' } })
		await flush()

		expect(axios.get.mock.calls[1][1].params).toMatchObject({ from: '2025-01-01', to: '2025-03-31' })
		const [, last] = wrapper.vm.bucketData.series
		expect(last).toMatchObject({ name: 'Previous year', type: 'line', data: [90, null, 310], cnCompare: true })
		expect(wrapper.vm.mergedOptions.stroke.dashArray).toEqual([0, 5])
		expect(wrapper.vm.mergedOptions.stroke.width).toEqual([0, 2])
	})

	it('still shows this year when last year cannot be read', async () => {
		axios.get.mockImplementation((url, { params }) => (params.from.startsWith('2025')
			? Promise.reject(new Error('down'))
			: Promise.resolve({ data: { groups: THIS_YEAR } })))
		const wrapper = mountChart({ ...invoices, bucket: { ...invoices.bucket, compare: 'previous-year' } })
		await flush()

		expect(wrapper.vm.bucketData.series).toEqual([{ name: 'netAmount', data: [100, 200, 300] }])
	})
})

describe('shiftYears / bucketValuesOn', () => {
	it('moves the year and keeps the rest', () => {
		expect(shiftYears('2026-03-01T00:00:00.000Z', -1)).toBe('2025-03-01T00:00:00.000Z')
		expect(shiftYears('2026-03', 1)).toBe('2027-03')
		expect(shiftYears('2024-02-29', 1)).toBe('2025-02-28')
		expect(shiftYears('w12', 1)).toBe('w12')
	})

	it('reads values on the given keys, with a stand-in for a missing one', () => {
		expect(bucketValuesOn(['a', 'b'], [{ key: 'b', value: '3' }], null)).toEqual([null, 3])
	})
})
