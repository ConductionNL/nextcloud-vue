/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * `barListAvatars`: a bar list of people draws an initials avatar before each
 * label, rows 42px apart (LpTeamLead "Werkvoorraad per medewerker"). The
 * default bar list is untouched.
 *
 * @spec openspec/changes/chart-bar-list-avatars/specs/chart-bar-list-avatars/spec.md
 */
import { mount } from '@vue/test-utils'
import fs from 'fs'
import path from 'path'
import CnChartWidget from '../../src/components/CnChartWidget/CnChartWidget.vue'
import { barListInitials } from '../../src/components/CnChartWidget/barListInitials.js'

const props = { type: 'bar-list', categories: ['Yusuf Demir', 'Lotte de Graaf', 'Noor El Idrissi'], series: [{ name: 'Open', data: [9, 3, 2] }] }
const widget = fs.readFileSync(path.join(__dirname, '../../src/components/CnChartWidget/CnChartWidget.vue'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

/**
 * The declarations of a rule.
 *
 * @param {string} selector The exact selector.
 * @return {string} Its body, or '' when there is no such rule.
 */
function rule(selector) {
	const at = widget.indexOf(selector + ' {')
	return at === -1 ? '' : widget.slice(at, widget.indexOf('}', at))
}

describe('CnChartWidget bar-list: avatars', () => {
	it('draws the initials before each label', () => {
		const wrapper = mount(CnChartWidget, { props: { ...props, barListAvatars: true } })
		expect(wrapper.find('.cn-chart-widget__bar-list').classes()).toContain('cn-chart-widget__bar-list--avatars')
		const avatars = wrapper.findAll('[data-testid="cn-chart-widget-bar-avatar"]')
		expect(avatars.map((a) => a.text())).toEqual(['YD', 'LG', 'NE'])
		expect(avatars[0].attributes('aria-hidden')).toBe('true')
		expect(wrapper.findAll('.cn-chart-widget__bar-label').map((l) => l.text())).toEqual(props.categories)
	})

	it('leaves the default bar list alone', () => {
		const wrapper = mount(CnChartWidget, { props })
		expect(wrapper.find('[data-testid="cn-chart-widget-bar-avatar"]').exists()).toBe(false)
		expect(wrapper.find('.cn-chart-widget__bar-list').classes()).not.toContain('cn-chart-widget__bar-list--avatars')
	})

	it('derives initials from the label', () => {
		expect(barListInitials('Lotte de Graaf')).toBe('LG')
		expect(barListInitials('  ingrid  ')).toBe('I')
		expect(barListInitials('Émile Zola')).toBe('ÉZ')
		expect(barListInitials('')).toBe('')
		expect(barListInitials(null)).toBe('')
	})

	it('draws a 28px round avatar in theme colours, rows 14px apart', () => {
		expect(rule('.cn-chart-widget__bar-list--avatars')).toContain('gap: var(--cn-chart-bar-list-gap, 14px);')
		const avatar = rule('.cn-chart-widget__bar-avatar')
		expect(avatar).toContain('width: 28px;')
		expect(avatar).toContain('height: 28px;')
		expect(avatar).toContain('border-radius: 50%;')
		expect(avatar).toContain('background: var(--color-primary-element-light);')
		expect(avatar).not.toMatch(/#[0-9a-f]{3,6}\b/i)
	})

	it('is a dashboard chart option', () => {
		const page = fs.readFileSync(path.join(__dirname, '../../src/components/CnDashboardPage/CnDashboardPage.vue'), 'utf8')
		expect(page).toMatch(/'barListAvatars',/)
	})
})
