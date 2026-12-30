/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * analyticsChart turns NC Analytics' own report data and chart config into
 * CnChartWidget props, so the chart is drawn by the library's apexcharts
 * widget and Analytics' chart logic is not re-implemented.
 *
 * @spec openregister/openspec/specs/integration-analytics/spec.md#requirement-embedded-chart-rendering-via-shared-library
 */

import { analyticsChartType, analyticsDataUrl, chartFromAnalytics, fetchAnalyticsChart } from '../analyticsChart.js'

describe('analyticsChart', () => {
	it('reads the report data from NC Analytics\' data endpoint', () => {
		expect(analyticsDataUrl(12)).toBe('/apps/analytics/data/12')
	})

	it.each([
		['column', 'bar'],
		['columnSt', 'bar'],
		['barSt', 'bar'],
		['line', 'line'],
		['area', 'area'],
		['doughnut', 'donut'],
		['pie', 'pie'],
		['funnel', 'bar'],
		[undefined, 'bar'],
	])('maps the Analytics chart kind %s to %s', (kind, type) => {
		expect(analyticsChartType(kind)).toBe(type)
	})

	it('two columns: the first is the category, the last the value', () => {
		expect(chartFromAnalytics({
			header: ['Month', 'Cases'],
			data: [['Jan', '3'], ['Feb', 5]],
			options: { chart: 'line' },
		})).toEqual({ type: 'line', series: [{ name: 'Cases', data: [3, 5] }], categories: ['Jan', 'Feb'], labels: [] })
	})

	it('three columns: the first names the series, the second the category', () => {
		const chart = chartFromAnalytics({
			header: ['Team', 'Month', 'Cases'],
			data: [['A', 'Jan', 1], ['B', 'Jan', 2], ['A', 'Feb', 3]],
			options: { chart: 'column' },
		})
		expect(chart.categories).toEqual(['Jan', 'Feb'])
		expect(chart.series).toEqual([{ name: 'A', data: [1, 3] }, { name: 'B', data: [2, 0] }])
	})

	it('a doughnut draws slices with labels', () => {
		expect(chartFromAnalytics({
			data: [['Open', 4], ['Closed', 6]],
			options: { chart: 'doughnut' },
		})).toEqual({ type: 'donut', series: [4, 6], labels: ['Open', 'Closed'], categories: [] })
	})

	it.each([
		[null],
		[{ error: 'inconsistent report', data: [] }],
		[{ data: [] }],
		[{ data: [['only one column']] }],
	])('nothing to draw gives null (%#)', (answer) => {
		expect(chartFromAnalytics(answer)).toBeNull()
	})

	it('a refused or failed read gives null', async () => {
		await expect(fetchAnalyticsChart(3, () => Promise.resolve({ ok: false, status: 403 }))).resolves.toBeNull()
		const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
		await expect(fetchAnalyticsChart(3, () => Promise.reject(new Error('down')))).resolves.toBeNull()
		warn.mockRestore()
		await expect(fetchAnalyticsChart('', jest.fn())).resolves.toBeNull()
	})
})
