/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * `barListWeighted`: a bar list of the pipeline per stage with, inside each
 * bar, the stage's value weighted by its win chance (LpCommercial).
 *
 * @spec openspec/changes/chart-bar-list-weighted/specs/chart-bar-list-weighted/spec.md
 */
import { mount } from '@vue/test-utils'
import CnChartWidget from '../../src/components/CnChartWidget/CnChartWidget.vue'

const props = { type: 'bar-list', categories: ['Lead', 'Offerte', 'Onderhandeling'], series: [{ name: 'value', data: [10000, 20000, 5000] }] }

/**
 * The width percentage in a style attribute.
 *
 * @param {import('@vue/test-utils').DOMWrapper} element The element.
 * @return {number}
 */
function widthOf(element) {
	return Number.parseFloat(element.attributes('style').match(/width:\s*([\d.]+)%/)[1])
}

describe('CnChartWidget bar-list: weighted second bar', () => {
	it('draws the weighted bar on the same scale and writes its value', () => {
		const wrapper = mount(CnChartWidget, { props: { ...props, barListWeighted: { factors: { Lead: 10, Offerte: 50 } } } })
		const rows = wrapper.findAll('.cn-chart-widget__bar-row')
		const weighted = rows.map((row) => row.find('[data-testid="cn-chart-widget-bar-weighted"]'))
		expect(widthOf(weighted[0])).toBeCloseTo(5, 5)
		expect(widthOf(weighted[1])).toBeCloseTo(50, 5)
		expect(weighted[2].exists()).toBe(false)
		expect(wrapper.vm.barListRows.map((row) => row.weighted)).toEqual([1000, 10000, null])
		expect(rows[1].find('[data-testid="cn-chart-widget-bar-weighted-value"]').exists()).toBe(true)
		expect(rows[2].find('[data-testid="cn-chart-widget-bar-weighted-value"]').exists()).toBe(false)
	})

	it('reads factors from a list in the endpoint answer', async () => {
		const wrapper = mount(CnChartWidget, { props: { ...props, barListWeighted: { factorsPath: 'pipeline.stages' } } })
		await wrapper.setData({ epData: { pipeline: { stages: [{ name: 'Lead', probability: 10 }, { id: 'x', title: 'Onderhandeling', probability: 90 }] } } })
		expect(wrapper.vm.barListRows.map((row) => row.weighted)).toEqual([1000, null, 4500])
	})

	it('takes factors as fractions with percent false, and fills {value} in the label', () => {
		const wrapper = mount(CnChartWidget, { props: { ...props, barListWeighted: { factors: [{ key: 'Lead', factor: 0.5 }], percent: false, label: 'weighted {value}' } } })
		const row = wrapper.vm.barListRows[0]
		expect(row.weighted).toBe(5000)
		expect(row.weightedText.startsWith('weighted ')).toBe(true)
		expect(row.weightedText).not.toContain('{value}')
	})

	it('draws the bar list as before without the option', () => {
		const wrapper = mount(CnChartWidget, { props })
		expect(wrapper.find('[data-testid="cn-chart-widget-bar-weighted"]').exists()).toBe(false)
		expect(wrapper.find('.cn-chart-widget__bar-track--weighted').exists()).toBe(false)
		expect(wrapper.vm.barListRows.every((row) => row.weightedShare === null && row.weightedText === '')).toBe(true)
	})

	it('draws no weighted bar in the value-at-end look', () => {
		const wrapper = mount(CnChartWidget, { props: { ...props, barValueAtEnd: true, barListWeighted: { factors: { Lead: 10 } } } })
		expect(wrapper.find('[data-testid="cn-chart-widget-bar-weighted"]').exists()).toBe(false)
	})
})
