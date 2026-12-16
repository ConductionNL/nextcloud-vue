/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * A target that differs per category (board conduction/LpCommercial
 * "Prognose per maand": a monthly target over stacked bars).
 *
 * @spec openspec/changes/chart-reference-values-per-category/specs/chart-reference-values-per-category/spec.md
 */

jest.mock('../../src/composables/useDataSource.js', () => ({
	useDataSource: () => ({
		data: { value: null },
		loading: { value: false },
		error: { value: null },
		refetch: jest.fn(),
	}),
}))

import { mount } from '@vue/test-utils'
import CnChartWidget from '../../src/components/CnChartWidget/CnChartWidget.vue'

const barProps = {
	type: 'bar',
	series: [{ name: 'Invoiced', data: [40, 50, 30] }, { name: 'Weighted', data: [10, 20, 30] }],
	categories: ['Oct', 'Nov', 'Dec'],
}

describe('CnChartWidget reference values per category', () => {
	it('draws a short line at each category\'s target, the label on the last', () => {
		const w = mount(CnChartWidget, {
			props: { ...barProps, referenceLines: [{ values: [60, 70, 80], label: 'Target {value}', color: '#123456' }] },
			global: { provide: { cnTranslate: (s) => (s === 'Target {value}' ? 'Doel {value}' : s) } },
		})
		const points = w.vm.mergedOptions.annotations.points
		expect(points.map((point) => [point.x, point.y])).toEqual([['Oct', 60], ['Nov', 70], ['Dec', 80]])
		expect(points[0].marker.shape).toBe('line')
		expect(points[0].marker.strokeColor).toBe('#123456')
		expect(points[0].label.text).toBe('')
		expect(points[2].label.text).toBe('Doel 80')
		expect(w.vm.mergedOptions.annotations.yaxis).toBeUndefined()
	})

	it('reads a map keyed by category from the endpoint answer and skips a category without one', async () => {
		const w = mount(CnChartWidget, { props: { ...barProps, referenceLines: [{ valuesPath: 'targets' }] } })
		await w.setData({ epData: { targets: { Oct: 60, Dec: '80' } } })
		const points = w.vm.mergedOptions.annotations.points
		expect(points.map((point) => [point.x, point.y])).toEqual([['Oct', 60], ['Dec', 80]])
	})

	it('keeps a single-value line on the value axis beside the per-category one', () => {
		const w = mount(CnChartWidget, { props: { ...barProps, referenceLines: [{ value: 50, label: 'Norm' }, { values: [60, 70, 80] }] } })
		expect(w.vm.mergedOptions.annotations.yaxis).toHaveLength(1)
		expect(w.vm.mergedOptions.annotations.points).toHaveLength(3)
	})

	it('draws none on a horizontal bar chart or a pie', () => {
		const horizontal = mount(CnChartWidget, { props: { ...barProps, horizontal: true, referenceLines: [{ values: [60, 70, 80] }] } })
		expect(horizontal.vm.referencePointAnnotations).toEqual([])
		const pie = mount(CnChartWidget, { props: { type: 'pie', series: [1, 2, 3], labels: ['a', 'b', 'c'], referenceLines: [{ values: [1, 2, 3] }] } })
		expect(pie.vm.referencePointAnnotations).toEqual([])
	})

	it('leaves the options unchanged without per-category values', () => {
		const w = mount(CnChartWidget, { props: barProps })
		expect(w.vm.referencePointAnnotations).toEqual([])
		expect(w.vm.mergedOptions.annotations).toBeUndefined()
	})
})
