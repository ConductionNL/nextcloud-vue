/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Nextcloud's server.css draws every dt as a 130px right-aligned unwrapped
 * box and pads dt and dd. In the countdown's facts grid a label longer than
 * 130px ("Ontvangstbevestiging", board DqComplaints Termijn) ran into its
 * value: the widget resets both, so the label column is as wide as its
 * longest label.
 */
import fs from 'fs'
import path from 'path'

const sfc = fs.readFileSync(path.join(__dirname, '../../src/components/CnCountdownWidget/CnCountdownWidget.vue'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

/**
 * The body of the rule written for exactly this selector.
 *
 * @param {string} css The stylesheet text.
 * @param {string} selector The selector.
 * @return {string} The rule body, or ''.
 */
function rule(css, selector) {
	const at = css.indexOf(selector + ' {')
	return at === -1 ? '' : css.slice(at, css.indexOf('}', at))
}

describe('CnCountdownWidget facts', () => {
	it('sizes the label column to its labels, without the server\'s dt box', () => {
		expect(rule(sfc, '.cn-countdown-widget__facts')).toContain('grid-template-columns: max-content 1fr')
		const dt = rule(sfc, '.cn-countdown-widget__facts dt')
		expect(dt).toContain('width: auto')
		expect(dt).toContain('text-align: start')
		expect(dt).toContain('white-space: normal')
		expect(dt).toContain('padding: 0')
		expect(rule(sfc, '.cn-countdown-widget__facts dd')).toContain('padding: 0')
	})
})
