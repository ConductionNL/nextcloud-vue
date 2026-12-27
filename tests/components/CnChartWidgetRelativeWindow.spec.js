/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * CnChartWidget `dataSource.bucket.relativeWindow`: a bucketed chart over a
 * window relative to today (the coming six months), whatever the date chip
 * says. Without the option the chip range is sent as before.
 *
 * @spec openspec/changes/chart-relative-window/specs/chart-bucket-data-source/spec.md
 */

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn() },
}))
jest.mock('@nextcloud/router', () => ({
	__esModule: true,
	generateUrl: jest.fn((p) => `/nc${p}`),
}))

/* Below the mocks on purpose: the widget lazily imports axios/router. */
import axios from '@nextcloud/axios'
import { shallowMount } from '@vue/test-utils'
import { ref } from 'vue'
import CnChartWidget from '../../src/components/CnChartWidget/CnChartWidget.vue'
import { relativeWindowRange } from '../../src/components/CnChartWidget/relativeWindow.js'

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

const LAST_7 = { from: '2026-12-21T00:00:00.000Z', to: '2026-12-27T23:59:59.999Z', preset: 'last-7' }

describe('relativeWindowRange', () => {
	it('the next six months start at the current month', () => {
		expect(relativeWindowRange({ unit: 'month', count: 6 }, new Date(2026, 11, 27, 15, 0))).toEqual({
			from: '2026-12-01T00:00:00.000Z',
			to: '2027-05-31T23:59:59.999Z',
		})
	})

	it('is the same window on any day of the month', () => {
		const first = relativeWindowRange({ unit: 'month', count: 6 }, new Date(2026, 11, 1, 0, 5))
		const last = relativeWindowRange({ unit: 'month', count: 6 }, new Date(2026, 11, 31, 23, 55))
		expect(first).toEqual(last)
	})

	it('an offset moves the start by whole units', () => {
		expect(relativeWindowRange({ unit: 'month', count: 3, offset: -1 }, new Date(2026, 0, 15))).toEqual({
			from: '2025-12-01T00:00:00.000Z',
			to: '2026-02-28T23:59:59.999Z',
		})
	})

	it('a week starts on Monday', () => {
		expect(relativeWindowRange({ unit: 'week', count: 2 }, new Date(2026, 11, 27))).toEqual({
			from: '2026-12-21T00:00:00.000Z',
			to: '2027-01-03T23:59:59.999Z',
		})
	})

	it('days and years count whole units', () => {
		expect(relativeWindowRange({ unit: 'day', count: 1 }, new Date(2026, 1, 28, 9))).toEqual({
			from: '2026-02-28T00:00:00.000Z',
			to: '2026-02-28T23:59:59.999Z',
		})
		expect(relativeWindowRange({ unit: 'year', count: 2 }, new Date(2026, 5, 1))).toEqual({
			from: '2026-01-01T00:00:00.000Z',
			to: '2027-12-31T23:59:59.999Z',
		})
	})

	it.each([
		[undefined],
		[null],
		[{ unit: 'fortnight', count: 2 }],
		[{ unit: 'month', count: 0 }],
		[{ unit: 'month', count: 1.5 }],
		[{ unit: 'month', count: 6, offset: 'soon' }],
	])('answers null for %p', (win) => {
		expect(relativeWindowRange(win, new Date(2026, 11, 27))).toBeNull()
	})
})

describe('CnChartWidget — bucket.relativeWindow', () => {
	beforeEach(() => {
		axios.get.mockReset()
		axios.get.mockResolvedValue({ data: { groups: [] } })
		jest.useFakeTimers({ now: new Date(2026, 11, 27, 12, 0), doNotFake: ['setTimeout', 'nextTick', 'setImmediate'] })
	})

	afterEach(() => {
		jest.useRealTimers()
	})

	const dataSource = (bucket) => ({
		register: 'shillinq',
		schema: 'ARInvoice',
		bucket: { field: 'invoiceDate', interval: 'month', metric: 'sum', metricField: 'netAmount', ...bucket },
	})

	const mountChart = (bucket, range) => shallowMount(CnChartWidget, {
		propsData: { type: 'bar', dataSource: dataSource(bucket) },
		global: { provide: { cnDashboardDateRange: range } },
	})

	it('shows the six months from the current month, not the date chip', async () => {
		mountChart({ relativeWindow: { unit: 'month', count: 6 } }, ref({ ...LAST_7 }))
		await flush()

		expect(axios.get).toHaveBeenCalledTimes(1)
		expect(axios.get.mock.calls[0][1].params).toMatchObject({
			from: '2026-12-01T00:00:00.000Z',
			to: '2027-05-31T23:59:59.999Z',
		})
	})

	it('does not refetch when the chip changes', async () => {
		const range = ref({ ...LAST_7 })
		const wrapper = mountChart({ relativeWindow: { unit: 'month', count: 6 } }, range)
		await flush()
		range.value = { from: '2026-11-28T00:00:00.000Z', to: '2026-12-27T23:59:59.999Z', preset: 'last-30' }
		await wrapper.vm.$nextTick()
		await flush()

		expect(axios.get).toHaveBeenCalledTimes(1)
	})

	it('without the option still sends the chip range', async () => {
		mountChart({}, ref({ ...LAST_7 }))
		await flush()

		expect(axios.get.mock.calls[0][1].params).toMatchObject({ from: LAST_7.from, to: LAST_7.to })
	})
})
