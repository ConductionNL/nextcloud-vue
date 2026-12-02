/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A host sets the bar-list row metrics through CSS variables: row gap, line
 * columns, track height and radius, value weight. Each falls back to the
 * value the variant draws today.
 *
 * @spec openspec/changes/chart-bar-list-metrics-vars/specs/chart-bar-list-metrics-vars/spec.md
 */
import fs from 'fs'
import path from 'path'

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

describe('CnChartWidget bar-list: metrics variables', () => {
	it('falls back to today\'s default bar list', () => {
		expect(rule('.cn-chart-widget__bar-list')).toContain('gap: var(--cn-chart-bar-list-gap, 10px);')
		expect(rule('.cn-chart-widget__bar-line')).toContain('grid-template-columns: var(--cn-chart-bar-line-columns, minmax(80px, 170px) minmax(0, 1fr) minmax(36px, max-content));')
		const track = rule('.cn-chart-widget__bar-track')
		expect(track).toContain('height: var(--cn-chart-bar-track-height, 14px);')
		expect(track).toContain('border-radius: var(--cn-chart-bar-track-radius, 4px);')
		expect(rule('.cn-chart-widget__bar-value')).toContain('font-weight: var(--cn-chart-bar-value-weight, 600);')
	})

	it('falls back to today\'s avatars and wide variants', () => {
		expect(rule('.cn-chart-widget__bar-list--avatars')).toContain('gap: var(--cn-chart-bar-list-gap, 14px);')
		expect(rule('.cn-chart-widget__bar-list--wide')).toContain('gap: var(--cn-chart-bar-list-gap, 12px);')
	})
})
