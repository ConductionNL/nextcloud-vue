/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * `content.comparePrevious` reads a register aggregate over the current
 * period so far and over the same stretch of the previous one, and draws the
 * trend sublabel from the two.
 */
import axios from '@nextcloud/axios'
import { mount } from '@vue/test-utils'
import CnStatWidget from '../../src/components/CnStatWidget/CnStatWidget.vue'
import { filterInWindow, previousPeriodWindows } from '../../src/utils/previousPeriod.js'

jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({ __esModule: true, generateUrl: jest.fn((p, params = {}) => `/nc${p.replace(/\{(\w+)\}/g, (m, k) => params[k])}`) }))

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))
const stubs = { NcLoadingIcon: { name: 'NcLoadingIcon', template: '<span class="loading" />' } }

/**
 * Mount a sum tile whose aggregation answers `current` for the window that
 * reaches now and `previous` for the other one.
 *
 * @param {object} extra Extra content.
 * @param {number|null} current The current period's sum.
 * @param {number|null} previous The previous period's sum.
 * @return {Promise<object>} The wrapper.
 */
async function mountTile(extra, current, previous) {
	const windows = previousPeriodWindows('month')
	axios.get.mockImplementation(async (url, { params }) => {
		const from = params['filter[created][gte]']
		return { data: { value: from === windows.previous.from ? previous : current } }
	})
	const content = {
		label: 'Won value',
		source: { register: 'pipelinq', schema: 'lead', metric: 'sum', field: 'value', filter: { status: 'won' } },
		comparePrevious: { field: 'created', unit: 'month' },
		...extra,
	}
	const wrapper = mount(CnStatWidget, { propsData: { content }, stubs, provide: { cnWorkspaceContext: {} } })
	for (let i = 0; i < 4; i++) {
		await flush()
	}
	return wrapper
}

describe('previousPeriodWindows', () => {
	it('compares the month so far with the same stretch of last month', () => {
		const now = new Date(2026, 11, 15, 12, 0, 0)
		const w = previousPeriodWindows('month', now)
		expect(w.current.from).toBe(new Date(2026, 11, 1).toISOString())
		expect(w.current.to).toBe(now.toISOString())
		expect(w.previous.from).toBe(new Date(2026, 10, 1).toISOString())
		expect(w.previous.to).toBe(new Date(2026, 10, 15, 12, 0, 0).toISOString())
	})

	it('caps the previous window at the end of a shorter previous month', () => {
		const now = new Date(2026, 2, 31, 10, 0, 0)
		const w = previousPeriodWindows('month', now)
		expect(w.previous.from).toBe(new Date(2026, 1, 1).toISOString())
		expect(w.previous.to).toBe(new Date(2026, 2, 1).toISOString())
	})

	it('starts a week on Monday', () => {
		const w = previousPeriodWindows('week', new Date(2026, 11, 17, 9, 0, 0))
		expect(w.current.from).toBe(new Date(2026, 11, 14).toISOString())
		expect(w.previous.from).toBe(new Date(2026, 11, 7).toISOString())
	})

	it('knows no other unit', () => {
		expect(previousPeriodWindows('fortnight')).toBeNull()
	})

	it('adds the window to an operator map already on the field', () => {
		expect(filterInWindow({ created: { isnull: false }, status: 'won' }, 'created', { from: 'a', to: 'b' }))
			.toEqual({ created: { isnull: false, gte: 'a', lt: 'b' }, status: 'won' })
	})
})

describe('CnStatWidget: comparePrevious', () => {
	beforeEach(() => jest.clearAllMocks())

	it('shows the current period and the change against the previous one', async () => {
		const w = await mountTile({}, 1500, 1000)
		expect(w.vm.value).toBe(1500)
		expect(w.vm.previousValue).toBe(1000)
		expect(w.find('[data-testid="cn-stat-widget-trend"]').text()).toContain('+50.0%')
		expect(axios.get).toHaveBeenCalledTimes(2)
		const params = axios.get.mock.calls.map((c) => c[1].params)
		params.forEach((p) => {
			expect(p['filter[status]']).toBe('won')
			expect(p['filter[created][lt]']).toBeTruthy()
		})
	})

	it('tints a fall red when up is good', async () => {
		const w = await mountTile({}, 500, 1000)
		expect(w.vm.formattedTrend).toBe('-50.0%')
		expect(w.vm.trendIcon).toBe('TrendingDown')
	})

	it('says there is nothing to compare with when the previous period is empty', async () => {
		const w = await mountTile({ noPreviousText: 'No earlier month' }, 1500, 0)
		expect(w.find('[data-testid="cn-stat-widget-trend"]').exists()).toBe(false)
		expect(w.find('[data-testid="cn-stat-widget-no-previous"]').text()).toBe('No earlier month')
	})

	it('leaves a tile without comparePrevious as it was', async () => {
		axios.get.mockResolvedValue({ data: { value: 7 } })
		const content = { label: 'Won value', source: { register: 'pipelinq', schema: 'lead', metric: 'sum', field: 'value' } }
		const w = mount(CnStatWidget, { propsData: { content }, stubs, provide: { cnWorkspaceContext: {} } })
		for (let i = 0; i < 4; i++) {
			await flush()
		}
		expect(w.vm.value).toBe(7)
		expect(w.vm.trendPct).toBeNull()
		expect(axios.get).toHaveBeenCalledTimes(1)
	})
})
