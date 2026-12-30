/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * `barNorm.comparePath`: complaints per category drawn as counts, a row red
 * when its rise on the quarter before (a second list in the answer) is past
 * the norm (dossiq "Complaints per category", subtitle "Red: more than 50 %
 * up on the quarter before").
 *
 * @spec openspec/specs/chart-bar-list-norm/spec.md#requirement-a-bar-list-row-can-be-judged-by-a-figure-beside-its-value
 */
import { mount } from '@vue/test-utils'
import CnChartWidget from '../../src/components/CnChartWidget/CnChartWidget.vue'

const props = {
	type: 'bar-list',
	barValueAtEnd: true,
	categories: ['Wachttijd balie', 'Bejegening', 'Afvalinzameling'],
	series: [{ name: 'Complaints', data: [4, 9, 2] }],
	barNorm: { value: 50, comparePath: 'byCategory.risePercent', tone: 'error', mark: false },
}

describe('CnChartWidget bar-list: norm judged by a figure beside the value', () => {
	it('colours the rows whose figure is past the norm, not the rows with the most', async () => {
		const wrapper = mount(CnChartWidget, { props })
		await wrapper.setData({ epData: { byCategory: { risePercent: [100, 12, null] } } })
		const rows = wrapper.findAll('.cn-chart-widget__bar-row')
		expect(rows.map((row) => row.attributes('data-over-norm') === 'true')).toEqual([true, false, false])
		expect(rows[0].classes()).toContain('cn-chart-widget__bar-row--error')
		expect(wrapper.find('[data-testid="cn-chart-widget-bar-norm"]').exists()).toBe(false)
	})

	it('keeps the bars on the scale of their own values, not the norm\'s', async () => {
		const wrapper = mount(CnChartWidget, { props })
		await wrapper.setData({ epData: { byCategory: { risePercent: [100, 12, null] } } })
		const shares = wrapper.findAll('.cn-chart-widget__bar-fill')
			.map((fill) => Number((fill.attributes('style') || '').match(/(?:width|flex-basis):\s*([\d.]+)%/)[1]))
		expect(shares[1]).toBeCloseTo(100)
		expect(shares[0]).toBeCloseTo((4 / 9) * 100)
	})

	it('colours nothing while the answer has no such list', () => {
		const wrapper = mount(CnChartWidget, { props })
		expect(wrapper.findAll('[data-over-norm="true"]')).toHaveLength(0)
	})

	it('draws no norm mark on tracks when rows are judged by another figure', async () => {
		const wrapper = mount(CnChartWidget, { props: { ...props, barValueAtEnd: false, barNorm: { value: 50, comparePath: 'rise' } } })
		await wrapper.setData({ epData: { rise: [60, 0, 0] } })
		expect(wrapper.find('[data-testid="cn-chart-widget-bar-norm"]').exists()).toBe(false)
		expect(wrapper.findAll('[data-over-norm="true"]')).toHaveLength(1)
	})
})
