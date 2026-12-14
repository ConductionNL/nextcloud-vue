/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * ApexCharts loads after the window's load event while the page is still
 * loading (its chunk and first draw no longer hold the load event), and the
 * chart shows a busy box meanwhile, not the "unavailable" text.
 */

import { mount } from '@vue/test-utils'

/**
 * Pretend the document is still loading until the test says otherwise.
 *
 * @return {{ finish: Function, restore: Function }} Controls.
 */
function documentStillLoading() {
	let state = 'loading'
	const spy = jest.spyOn(document, 'readyState', 'get').mockImplementation(() => state)
	return {
		finish() {
			state = 'complete'
			window.dispatchEvent(new Event('load'))
		},
		restore() {
			spy.mockRestore()
		},
	}
}

/**
 * Let pending promises and zero-delay timers run.
 *
 * @return {Promise<void>} Settles after them.
 */
async function settle() {
	for (let i = 0; i < 5; i++) {
		await new Promise((resolve) => setTimeout(resolve, 0))
	}
}

describe('ApexCharts loads after the page has loaded', () => {
	afterEach(() => {
		jest.useRealTimers()
		jest.restoreAllMocks()
	})

	it('does not load the chart component before the window load event', async () => {
		const page = documentStillLoading()
		let loader
		jest.isolateModules(() => {
			loader = require('../../src/components/CnChartWidget/apexChartsLoader.js')
		})
		const loaded = jest.fn()
		loader.loadApexCharts().then(loaded)
		await settle()
		expect(loaded).not.toHaveBeenCalled()
		expect(loader.loadedApexCharts()).toBeNull()

		page.finish()
		await settle()
		expect(loaded).toHaveBeenCalledTimes(1)
		expect(loaded.mock.calls[0][0]).toBeTruthy()
		expect(loader.loadedApexCharts()).toBe(loaded.mock.calls[0][0])
		page.restore()
	})

	it('loads anyway once the wait cap has passed without a load event', async () => {
		const page = documentStillLoading()
		jest.useFakeTimers()
		let loader
		jest.isolateModules(() => {
			loader = require('../../src/components/CnChartWidget/apexChartsLoader.js')
		})
		const loaded = jest.fn()
		loader.loadApexCharts().then(loaded)
		jest.advanceTimersByTime(loader.LOAD_WAIT_CAP_MS - 1)
		await Promise.resolve()
		expect(loaded).not.toHaveBeenCalled()

		jest.advanceTimersByTime(1)
		jest.runOnlyPendingTimers()
		jest.useRealTimers()
		await settle()
		expect(loaded).toHaveBeenCalledTimes(1)
		expect(loaded.mock.calls[0][0]).toBeTruthy()
		page.restore()
	})

	it('loads at once on a page that has already loaded', async () => {
		let loader
		jest.isolateModules(() => {
			loader = require('../../src/components/CnChartWidget/apexChartsLoader.js')
		})
		expect(document.readyState).toBe('complete')
		await expect(loader.loadApexCharts()).resolves.toBeTruthy()
	})

	it('shows a busy box while the chart component loads, then the chart', async () => {
		const page = documentStillLoading()
		let CnChartWidget
		jest.isolateModules(() => {
			CnChartWidget = require('../../src/components/CnChartWidget/CnChartWidget.vue').default
		})
		const wrapper = mount(CnChartWidget, { props: { type: 'bar', series: [{ name: 'n', data: [1] }], categories: ['a'], unavailableLabel: 'Chart unavailable' } })
		await settle()
		const box = wrapper.find('[data-testid="cn-chart-widget-loading"]')
		expect(box.exists()).toBe(true)
		expect(box.attributes('aria-busy')).toBe('true')
		expect(wrapper.text()).not.toContain('Chart unavailable')
		expect(wrapper.find('.cn-chart-widget__canvas').exists()).toBe(false)

		page.finish()
		await settle()
		expect(wrapper.find('[data-testid="cn-chart-widget-loading"]').exists()).toBe(false)
		expect(wrapper.find('.cn-chart-widget__canvas').exists()).toBe(true)
		wrapper.unmount()
		page.restore()
	})

	it('shows the unavailable text, not a busy box, when the chart component cannot load', async () => {
		jest.spyOn(console, 'error').mockImplementation(() => {})
		let CnChartWidget
		jest.isolateModules(() => {
			jest.doMock('vue3-apexcharts', () => {
				throw new Error('not installed')
			})
			CnChartWidget = require('../../src/components/CnChartWidget/CnChartWidget.vue').default
		})
		const wrapper = mount(CnChartWidget, { props: { type: 'bar', series: [{ name: 'n', data: [1] }], categories: ['a'], unavailableLabel: 'Chart unavailable' } })
		await settle()
		expect(wrapper.find('[data-testid="cn-chart-widget-loading"]').exists()).toBe(false)
		expect(wrapper.find('[aria-busy="true"]').exists()).toBe(false)
		expect(wrapper.text()).toContain('Chart unavailable')
		wrapper.unmount()
		jest.dontMock('vue3-apexcharts')
	})
})
