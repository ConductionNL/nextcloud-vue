/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The actions bar's search field and the board card checkbox. The search field sets its own border, which outranks
 * Nextcloud's input:focus border; without its own focus style a keyboard user
 * saw only a ring in the background colour (learniq's keyboard pass,
 * 30 Nov 2026; WCAG 2.4.7 and 1.4.11).
 */
import fs from 'fs'
import path from 'path'

describe('the board card checkbox focus', () => {
	const css = fs.readFileSync(path.join(__dirname, '../../src/css/board.css'), 'utf8')

	it('draws a main-text outline when the checkbox takes keyboard focus', () => {
		const rule = css.match(/\.cn-board-view \.cn-board-view__select:focus-visible\s*\{([^}]*)\}/)
		expect(rule).not.toBeNull()
		expect(rule[1]).toMatch(/outline:\s*2px solid var\(--color-main-text\)/)
	})
})

describe('actions bar search field focus', () => {
	const css = fs.readFileSync(path.join(__dirname, '../../src/css/actions-bar.css'), 'utf8')

	it('draws a main-text outline when the field takes keyboard focus', () => {
		const rule = css.match(/\.cn-actions-bar__search \.cn-actions-bar__search-input:focus-visible\s*\{([^}]*)\}/)
		expect(rule).not.toBeNull()
		expect(rule[1]).toMatch(/outline:\s*2px solid var\(--color-main-text\)/)
	})
})
