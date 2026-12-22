/**
 * Tests for CnAnalyticsCard — bespoke surface-aware widget for the
 * `analytics` integration.
 *
 * Covers each of the four AD-19 surfaces:
 *  - user-dashboard / app-dashboard: count headline + most-recently-
 *    modified report name + type badge;
 *  - detail-page: compact list with type icon + badge + view-all
 *    trail-off;
 *  - single-entity: type-icon + name chip with a sparkline.
 * Plus 503 unavailable handling that mirrors CnIntegrationCard.
 */

const { flushPromises, mount } = require('@vue/test-utils')
const CnAnalyticsCard = require('../CnAnalyticsCard.vue').default

const DEFAULT_PROPS = {
	register: 'reg',
	schema: 'schema',
	objectId: 'obj-1',
}

function makeReport(overrides = {}) {
	return {
		id: 42,
		title: 'Quarterly KPIs',
		url: '/index.php/apps/analytics/#/r/42',
		reportType: 1,
		modifiedAt: '2026-05-01T09:00:00Z',
		data: { id: 42, name: 'Quarterly KPIs', subheader: '', type: 1 },
		...overrides,
	}
}

describe('CnAnalyticsCard', () => {
	beforeEach(() => {
		global.fetch = jest.fn()
	})

	afterEach(() => {
		delete global.fetch
	})

	it('renders the empty label when there are no linked reports', async () => {
		global.fetch = jest.fn().mockResolvedValueOnce({ ok: true, status: 200, json: () => Promise.resolve({ results: [] }) })
		const wrapper = mount(CnAnalyticsCard, { propsData: { ...DEFAULT_PROPS } })
		await flushPromises()
		expect(wrapper.text()).toContain('No reports linked yet')
		wrapper.unmount()
	})

	it('renders a count headline + most-recent on the user-dashboard surface', async () => {
		global.fetch = jest.fn().mockResolvedValueOnce({
			ok: true,
			status: 200,
			json: () => Promise.resolve({
				results: [
					makeReport({ id: 1, title: 'Alpha', modifiedAt: '2026-04-01T09:00:00Z' }),
					makeReport({ id: 2, title: 'Bravo', modifiedAt: '2026-05-01T09:00:00Z' }),
					makeReport({ id: 3, title: 'Charlie', modifiedAt: '2026-03-01T09:00:00Z' }),
				],
			}),
		})
		const wrapper = mount(CnAnalyticsCard, { propsData: { ...DEFAULT_PROPS, surface: 'user-dashboard' } })
		await flushPromises()
		const txt = wrapper.text()
		expect(txt).toContain('3 reports')
		// most-recent (highest modifiedAt) shows
		expect(txt).toContain('Bravo')
		wrapper.unmount()
	})

	it('renders a compact list with view-all trail-off on the detail-page surface', async () => {
		global.fetch = jest.fn().mockResolvedValueOnce({
			ok: true,
			status: 200,
			json: () => Promise.resolve({
				results: [
					makeReport({ id: 1, title: 'A' }),
					makeReport({ id: 2, title: 'B' }),
					makeReport({ id: 3, title: 'C' }),
					makeReport({ id: 4, title: 'D' }),
					makeReport({ id: 5, title: 'E' }),
					makeReport({ id: 6, title: 'F' }),
				],
			}),
		})
		const wrapper = mount(CnAnalyticsCard, { propsData: { ...DEFAULT_PROPS, surface: 'detail-page' } })
		await flushPromises()
		const rows = wrapper.findAll('.cn-analytics-card__row')
		// COMPACT_LIMIT = 5
		expect(rows).toHaveLength(5)
		expect(wrapper.find('.cn-analytics-card__view-all').exists()).toBe(true)
		wrapper.unmount()
	})

	it('renders a chip on the single-entity surface', async () => {
		global.fetch = jest.fn().mockResolvedValueOnce({
			ok: true,
			status: 200,
			json: () => Promise.resolve(makeReport({ id: 7, title: 'Status report', reportType: 4 })),
		})
		const wrapper = mount(CnAnalyticsCard, { propsData: { ...DEFAULT_PROPS, surface: 'single-entity', value: '7' } })
		await flushPromises()
		const chip = wrapper.find('.cn-analytics-card__chip')
		expect(chip.exists()).toBe(true)
		expect(chip.text()).toContain('Status report')
		wrapper.unmount()
	})

	it('shows the unavailable label when the provider returns 503', async () => {
		global.fetch = jest.fn().mockResolvedValueOnce({ ok: false, status: 503, json: () => Promise.resolve({}) })
		const wrapper = mount(CnAnalyticsCard, { propsData: { ...DEFAULT_PROPS, surface: 'detail-page' } })
		await flushPromises()
		expect(wrapper.text()).toContain('NC Analytics is currently unavailable.')
		wrapper.unmount()
	})

	it('does not throw when fetch fails on the detail-page surface', async () => {
		const spy = jest.spyOn(console, 'error').mockImplementation(() => {})
		global.fetch = jest.fn().mockRejectedValueOnce(new Error('boom'))
		const wrapper = mount(CnAnalyticsCard, { propsData: { ...DEFAULT_PROPS, surface: 'detail-page' } })
		await flushPromises()
		expect(wrapper.text()).toContain('No reports linked yet')
		wrapper.unmount()
		spy.mockRestore()
	})

	describe('chart and refresh rates (integration-analytics)', () => {
		const answer = { header: ['Month', 'Permits'], data: [['Jan', 4], ['Feb', 7]], options: { chart: 'line' }, error: 0 }
		const routed = () => jest.fn((url) => Promise.resolve(String(url).startsWith('/apps/analytics/data/')
			? { ok: true, status: 200, json: () => Promise.resolve(answer) }
			: { ok: true, status: 200, json: () => Promise.resolve({ results: [makeReport({ id: 1, modifiedAt: '2026-04-01T09:00:00Z' }), makeReport({ id: 2, modifiedAt: '2026-05-01T09:00:00Z' })] }) }))
		const listCalls = () => global.fetch.mock.calls.filter((c) => !String(c[0]).startsWith('/apps/analytics/data/')).length

		afterEach(() => {
			jest.useRealTimers()
		})

		it('a dashboard surface draws the most recent report\'s chart from NC Analytics', async () => {
			global.fetch = routed()
			const wrapper = mount(CnAnalyticsCard, { propsData: { ...DEFAULT_PROPS, surface: 'user-dashboard' } })
			await flushPromises()
			expect(global.fetch.mock.calls.map((c) => c[0])).toContain('/apps/analytics/data/2')
			const widget = wrapper.find('[data-testid="cn-analytics-card-chart"]').findComponent({ name: 'CnChartWidget' })
			expect(widget.props('type')).toBe('line')
			expect(widget.props('series')).toEqual([{ name: 'Permits', data: [4, 7] }])
			wrapper.unmount()
		})

		it('a dashboard surface re-reads every five minutes, and stops when unmounted', async () => {
			jest.useFakeTimers()
			global.fetch = routed()
			const wrapper = mount(CnAnalyticsCard, { propsData: { ...DEFAULT_PROPS, surface: 'app-dashboard' } })
			await flushPromises()
			expect(listCalls()).toBe(1)
			jest.advanceTimersByTime(4 * 60 * 1000)
			await flushPromises()
			expect(listCalls()).toBe(1)
			jest.advanceTimersByTime(60 * 1000)
			await flushPromises()
			expect(listCalls()).toBe(2)
			wrapper.unmount()
			jest.advanceTimersByTime(10 * 60 * 1000)
			await flushPromises()
			expect(listCalls()).toBe(2)
		})

		it('a detail-page surface does not re-read on its own and draws no chart', async () => {
			jest.useFakeTimers()
			global.fetch = routed()
			const wrapper = mount(CnAnalyticsCard, { propsData: { ...DEFAULT_PROPS, surface: 'detail-page' } })
			await flushPromises()
			jest.advanceTimersByTime(6 * 60 * 1000)
			await flushPromises()
			expect(listCalls()).toBe(1)
			expect(global.fetch.mock.calls.some((c) => String(c[0]).startsWith('/apps/analytics/data/'))).toBe(false)
			expect(wrapper.find('[data-testid="cn-analytics-card-chart"]').exists()).toBe(false)
			wrapper.unmount()
		})
	})

	describe('single-entity sparkline (integration-analytics: Single-entity surface includes a sparkline)', () => {
		const single = (dataAnswer) => jest.fn((url) => Promise.resolve(String(url).startsWith('/apps/analytics/data/')
			? dataAnswer
			: { ok: true, status: 200, json: () => Promise.resolve(makeReport({ id: 7, reportId: 7, title: 'Permits' })) }))

		it('the chip carries a sparkline of the report\'s values', async () => {
			global.fetch = single({ ok: true, status: 200, json: () => Promise.resolve({ data: [['Jan', 4], ['Feb', 7], ['Mar', 5]], options: { chart: 'column' } }) })
			const wrapper = mount(CnAnalyticsCard, { propsData: { ...DEFAULT_PROPS, surface: 'single-entity', value: '7' } })
			await flushPromises()
			expect(global.fetch.mock.calls.map((c) => c[0])).toContain('/apps/analytics/data/7')
			const spark = wrapper.find('.cn-analytics-card__chip [data-testid="cn-analytics-card-sparkline"]')
			expect(spark.exists()).toBe(true)
			const widget = spark.findComponent({ name: 'CnChartWidget' })
			expect(widget.props('type')).toBe('line')
			expect(widget.props('series')[0].data).toEqual([4, 7, 5])
			expect(widget.props('options').chart.sparkline.enabled).toBe(true)
			wrapper.unmount()
		})

		it('a doughnut report sparks its slices', async () => {
			global.fetch = single({ ok: true, status: 200, json: () => Promise.resolve({ data: [['Open', 4], ['Closed', 6]], options: { chart: 'doughnut' } }) })
			const wrapper = mount(CnAnalyticsCard, { propsData: { ...DEFAULT_PROPS, surface: 'single-entity', value: '7' } })
			await flushPromises()
			expect(wrapper.find('[data-testid="cn-analytics-card-sparkline"]').findComponent({ name: 'CnChartWidget' }).props('series')[0].data).toEqual([4, 6])
			wrapper.unmount()
		})

		it('no sparkline when Analytics refuses the data; the chip stays', async () => {
			global.fetch = single({ ok: false, status: 403, json: () => Promise.resolve({}) })
			const wrapper = mount(CnAnalyticsCard, { propsData: { ...DEFAULT_PROPS, surface: 'single-entity', value: '7' } })
			await flushPromises()
			expect(wrapper.find('.cn-analytics-card__chip').exists()).toBe(true)
			expect(wrapper.find('[data-testid="cn-analytics-card-sparkline"]').exists()).toBe(false)
			wrapper.unmount()
		})
	})
})
