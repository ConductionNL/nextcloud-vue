/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A detail page's cards draw their frame in the board hairline, the token a
 * theme sets for every board card (board conduction/PqCustomer: cobalt-200).
 */
import fs from 'fs'
import path from 'path'

const css = fs.readFileSync(
	path.join(__dirname, '../../src/css/look-board-detail.css'),
	'utf8',
)
function rule(selector) {
	const at = css.indexOf(`${selector} {`)
	expect(at).toBeGreaterThanOrEqual(0)
	return css.slice(at, css.indexOf('}', at))
}

describe('detail page cards in the board look', () => {
	it('frame the body and side cards with the board hairline', () => {
		const frame = rule('.cn-look-board .cn-detail-card.cn-detail-card:not(.cn-detail-card--chromeless)')
		expect(frame).toContain('border: 1px solid var(--cn-board-hairline)')
		expect(css).toMatch(/\.cn-look-board \.cn-detail-page \.cn-widget-wrapper,\n\.cn-look-board \.cn-detail-card\.cn-detail-card:not\(\.cn-detail-card--chromeless\) \{/)
	})

	it('frame the History card identifier foot the same way', () => {
		expect(rule('.cn-look-board .cn-detail-page__side-identifier')).toContain('border: 1px solid var(--cn-board-hairline)')
	})

	it('fall back to the Nextcloud border colour when no theme sets the hairline', () => {
		expect(css
			+ fs.readFileSync(
				path.join(__dirname, '../../src/css/look-board.css'),
				'utf8',
			)).toMatch(/--cn-board-hairline:\s*var\(--color-border\)/)
	})
})
