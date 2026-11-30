/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * `barNorm`: a bar list against a norm (a team lead's lead time per case
 * type), and `endpointSource.series[].scale`.
 *
 * @spec openspec/changes/chart-bar-list-norm/specs/chart-bar-list-norm/spec.md
 */
import { mount } from '@vue/test-utils'
import CnChartWidget from '../../src/components/CnChartWidget/CnChartWidget.vue'

const props = { type: 'bar-list', categories: ['Eenmanszaak', 'UBO-opgave', 'Buitenlandse rechtspersoon'], series: [{ name: 'days', data: [1.2, 4.1, 6.5] }] }

describe('CnChartWidget bar-list: norm', () => {
	it('draws a row past the norm in the warning colour', () => {
		const wrapper = mount(CnChartWidget, { props: { ...props, barNorm: { value: 5 } } })
		const rows = wrapper.findAll('.cn-chart-widget__bar-row')
		expect(rows.map((row) => row.attributes('data-over-norm') === 'true')).toEqual([false, false, true])
		expect(rows[2].classes()).toContain('cn-chart-widget__bar-row--warning')
	})

	it('marks the norm on every track', () => {
		const wrapper = mount(CnChartWidget, { props: { ...props, barNorm: { value: 5 } } })
		const marks = wrapper.findAll('[data-testid="cn-chart-widget-bar-norm"]')
		expect(marks).toHaveLength(3)
		expect(Number.parseFloat(marks[0].attributes('style').match(/inset-inline-start:\s*([\d.]+)%/)[1])).toBeCloseTo((5 / 6.5) * 100, 1)
	})

	it('stretches the track to a norm above every value', () => {
		const wrapper = mount(CnChartWidget, { props: { ...props, series: [{ name: 'days', data: [2, 3] }], categories: ['a', 'b'], barNorm: { value: 5 } } })
		expect(wrapper.findAll('[data-over-norm="true"]')).toHaveLength(0)
		expect(wrapper.find('[data-testid="cn-chart-widget-bar-norm"]').attributes('style')).toContain('100%')
	})

	it('flags rows under a norm with direction below, in the error tone', () => {
		const wrapper = mount(CnChartWidget, { props: { ...props, barNorm: { value: 2, direction: 'below', tone: 'error' } } })
		const rows = wrapper.findAll('.cn-chart-widget__bar-row')
		expect(rows[0].classes()).toContain('cn-chart-widget__bar-row--error')
		expect(rows[1].attributes('data-over-norm')).toBeUndefined()
	})

	it('leaves the bar list alone without a norm', () => {
		const wrapper = mount(CnChartWidget, { props })
		expect(wrapper.find('[data-testid="cn-chart-widget-bar-norm"]').exists()).toBe(false)
		expect(wrapper.findAll('[data-over-norm="true"]')).toHaveLength(0)
	})

	it('reads the norm from the endpoint answer', async () => {
		const wrapper = mount(CnChartWidget, { props: { ...props, barNorm: { valuePath: 'summary.normDays' } } })
		await wrapper.setData({ epData: { summary: { normDays: 4 } } })
		expect(wrapper.vm.barNormValue).toBe(4)
	})

	it('scales an endpoint series', () => {
		const wrapper = mount(CnChartWidget, { props: { type: 'bar-list' } })
		expect(wrapper.vm.scaledSeriesValue({ scale: 0.125 }, 27.2)).toBeCloseTo(3.4, 5)
		expect(wrapper.vm.scaledSeriesValue({}, '7')).toBe(7)
	})
})
