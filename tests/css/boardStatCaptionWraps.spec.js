/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * In the board look a counter's caption beside its number wraps to a second
 * line, as LpDemoDeBron draws "bewoners op uw afdeling" at 1440, rather than
 * ending in an ellipsis. Read from the stylesheet.
 */
const fs = require('fs')
const path = require('path')

const css = fs.readFileSync(path.join(__dirname, '../../src/css/kpi-card.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

/**
 * The declarations of every rule whose selector list holds the selector.
 *
 * @param {string} selector The selector to look for.
 * @return {string} The bodies, joined.
 */
function bodiesFor(selector) {
	const re = /([^{}]+)\{([^{}]*)\}/g
	let body = ''
	let m
	while ((m = re.exec(css))) {
		if (m[1].split(',').map((s) => s.trim()).includes(selector)) {
			body += m[2]
		}
	}
	return body
}

describe('kpi-card.css: a board counter caption', () => {
	it('wraps to at most two lines beside the number', () => {
		const body = bodiesFor('.cn-kpi-card--board .cn-kpi-card__value-row .cn-kpi-card__label')
		expect(body).toMatch(/white-space:\s*normal/)
		expect(body).toMatch(/-webkit-line-clamp:\s*2/)
		expect(body).toMatch(/text-overflow:\s*clip/)
	})
})
