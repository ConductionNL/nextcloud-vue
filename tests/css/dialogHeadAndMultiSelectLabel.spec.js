/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The dialog head stays above the body's fields, and a board dialog's
 * multiple select shows its label above the field. jsdom has no layout, so
 * this reads the stylesheet.
 */

const fs = require('fs')
const path = require('path')
const postcss = require('postcss')

const root = postcss.parse(fs.readFileSync(path.resolve(__dirname, '../../src/css/dialog.css'), 'utf8'))

/**
 * The declarations of the rule with exactly this selector.
 *
 * @param {string} selector The selector.
 * @return {Record<string, string>} Property to value.
 */
function declsOf(selector) {
	const out = {}
	root.walkRules((rule) => {
		if (rule.selectors.includes(selector)) {
			rule.walkDecls((decl) => {
				out[decl.prop] = decl.value
			})
		}
	})
	return out
}

describe('dialog head and multiple select label', () => {
	it('puts the sticky head above NcSelect\'s chevron and clear button (z-index 999)', () => {
		const head = declsOf('.cn-dialog__head')
		expect(head.position).toBe('sticky')
		expect(Number(head['z-index'])).toBeGreaterThan(999)
	})

	it('sticks the board head to the top of the scroller, over its 22px padding', () => {
		const head = declsOf('.cn-dialog-board .dialog__content > .cn-dialog__head')
		expect(head.top).toBe('-22px')
		expect(head['padding-top']).toBe('22px')
	})

	it('stands a multiple select\'s label above its field in a board dialog', () => {
		const label = declsOf('.cn-dialog-board .dialog__content .nc-select.v-select.select.vs--multiple .select__label.select__label')
		expect(label.position).toBe('static')
		expect(label.transform).toBe('none')
	})
})
