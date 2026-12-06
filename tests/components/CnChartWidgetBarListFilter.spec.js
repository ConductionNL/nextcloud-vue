/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * `barListFilter` and `barListTotal`: LpDemoDrilldown's filter lists, a total
 * line over the rows, 32px rows, the chosen row bold with a darker bar.
 *
 * @spec openspec/specs/chart-bar-list-filter/spec.md
 */
import { mount } from '@vue/test-utils'
import fs from 'fs'
import path from 'path'
import CnChartWidget from '../../src/components/CnChartWidget/CnChartWidget.vue'

const props = { type: 'bar-list', categories: ['Zuid-Holland', 'Utrecht'], series: [{ name: 'count', data: [9148, 4231] }] }
const strip = (text) => text.replace(/\/\*[\s\S]*?\*\//g, '')
const widget = strip(fs.readFileSync(path.join(__dirname, '../../src/components/CnChartWidget/CnChartWidget.vue'), 'utf8'))
const board = strip(fs.readFileSync(path.join(__dirname, '../../src/css/look-board.css'), 'utf8'))

/**
 * The declarations of a rule.
 *
 * @param {string} css The stylesheet text.
 * @param {string} selector The exact selector.
 * @return {string} Its body, or '' when there is no such rule.
 */
function rule(css, selector) {
	const at = css.indexOf(selector + ' {')
	return at === -1 ? '' : css.slice(at, css.indexOf('}', at))
}

describe('CnChartWidget bar-list: filter list', () => {
	it('marks the list when asked', () => {
		const wrapper = mount(CnChartWidget, { props: { ...props, barListFilter: true } })
		expect(wrapper.find('.cn-chart-widget__bar-list').classes()).toContain('cn-chart-widget__bar-list--filter')
	})

	it('leaves the default bar list alone', () => {
		const wrapper = mount(CnChartWidget, { props })
		expect(wrapper.find('.cn-chart-widget__bar-list').classes()).not.toContain('cn-chart-widget__bar-list--filter')
		expect(wrapper.find('[data-testid="cn-chart-widget-bar-total"]').exists()).toBe(false)
	})

	it('draws 150px labels, 18px bars and 32px rows 4px apart', () => {
		expect(rule(widget, '.cn-chart-widget__bar-list--filter')).toContain('gap: 4px;')
		const line = rule(widget, '.cn-chart-widget__bar-list--filter .cn-chart-widget__bar-line')
		expect(line).toContain('grid-template-columns: 150px minmax(0, 1fr) 64px;')
		expect(line).toContain('line-height: 22px;')
		expect(line).toContain('padding: 5px 0;')
		expect(rule(widget, '.cn-chart-widget__bar-list--filter .cn-chart-widget__bar-track')).toContain('height: 18px;')
	})

	it('draws the chosen row bold with a darker bar, without a ring', () => {
		const selected = rule(widget, '.cn-chart-widget__bar-list--filter .cn-chart-widget__bar-line--selected')
		expect(selected).toContain('box-shadow: none;')
		expect(selected).toContain('font-weight: 700;')
		expect(rule(widget, '.cn-chart-widget__bar-list--filter .cn-chart-widget__bar-line--selected .cn-chart-widget__bar-fill')).toContain('color-mix(')
	})

	it('puts the footnote under a rule', () => {
		const wrapper = mount(CnChartWidget, { props: { ...props, barListFilter: true, footnote: 'Klik op een provincie.' } })
		expect(wrapper.find('.cn-chart-widget__footnote').classes()).toContain('cn-chart-widget__footnote--ruled')
		expect(rule(widget, '.cn-chart-widget__footnote.cn-chart-widget__footnote--ruled')).toContain('border-top: 1px solid var(--color-border);')
	})

	it('sums the rows into the total line, the sum in bold', () => {
		const wrapper = mount(CnChartWidget, { props: { ...props, barListTotal: 'Totaal {total} meldingen' } })
		const line = wrapper.find('[data-testid="cn-chart-widget-bar-total"]')
		expect(line.text().replace(/\s+/g, ' ')).toMatch(/^Totaal 13.379 meldingen$/)
		expect(line.find('strong').text()).toMatch(/^13.379$/)
	})

	it('sums every group, not only the drawn ones, under a limit', async () => {
		const wrapper = mount(CnChartWidget, { props: { ...props, barListTotal: 'Totaal {total} meldingen' } })
		wrapper.vm.groupByData = { series: [{ name: 'count', data: [9148] }], categories: ['Zuid-Holland'], labels: ['Zuid-Holland'], rawKeys: ['PV28'], total: 50000 }
		await wrapper.vm.$nextTick()
		expect(wrapper.vm.barListTotalParts.value).toMatch(/^50.000$/)
	})

	it('are dashboard chart options', () => {
		const page = fs.readFileSync(path.join(__dirname, '../../src/components/CnDashboardPage/CnDashboardPage.vue'), 'utf8')
		expect(page).toMatch(/'barListFilter',/)
		expect(page).toMatch(/'barListTotal',/)
	})

	it('keeps its 22px line (32px rows) under the board look, after the board bar-line rule', () => {
		const general = '.cn-look-board .cn-chart-widget__bar-line:not(.cn-look-nextcloud *)'
		const filter = '.cn-look-board .cn-chart-widget__bar-list--filter:not(.cn-look-nextcloud *) .cn-chart-widget__bar-line'
		expect(rule(board, filter)).toContain('line-height: 22px;')
		expect(board.indexOf(filter + ' {')).toBeGreaterThan(board.indexOf(general + ' {'))
	})
})
