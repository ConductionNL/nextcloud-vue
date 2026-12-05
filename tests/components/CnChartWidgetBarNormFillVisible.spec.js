/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A bar past the norm fills with the ELEMENT tone colour: on Nextcloud 34
 * --color-warning / --color-error are pale backgrounds that vanish on the
 * grey track.
 *
 * @spec openspec/changes/chart-bar-norm-fill-visible/specs/chart-bar-list-norm/spec.md
 */
import fs from 'fs'
import path from 'path'

const sfc = fs.readFileSync(path.join(__dirname, '../../src/components/CnChartWidget/CnChartWidget.vue'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

/**
 * @param {string} selector The exact selector of the rule.
 * @return {string} The rule's body.
 */
function rule(selector) {
	const at = sfc.indexOf(selector + ' {')
	return at < 0 ? '' : sfc.slice(at, sfc.indexOf('}', at))
}

describe('CnChartWidget bar-list: an over-norm bar stays visible', () => {
	it('fills a warning row with the element warning colour', () => {
		expect(rule('.cn-chart-widget__bar-row--warning .cn-chart-widget__bar-fill')).toContain('background: var(--color-element-warning, var(--color-warning))')
	})

	it('fills an error row with the element error colour', () => {
		expect(rule('.cn-chart-widget__bar-row--error .cn-chart-widget__bar-fill')).toContain('background: var(--color-element-error, var(--color-error))')
	})

	it('keeps the value text in the text tone colours', () => {
		expect(rule('.cn-chart-widget__bar-row--warning .cn-chart-widget__bar-value')).toContain('var(--color-warning-text')
		expect(rule('.cn-chart-widget__bar-row--error .cn-chart-widget__bar-value')).toContain('var(--color-error-text')
	})
})
