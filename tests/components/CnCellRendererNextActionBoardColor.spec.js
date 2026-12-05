/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * Under the board look a bordered next-action button keeps the colour its host
 * sets in --cn-next-action-color: the rule outranks the board's link-button
 * ink and falls back to the same main ink. jsdom draws no cascade, so the rule
 * is read from the source.
 *
 * @spec openspec/changes/next-action-color-board-look/specs/next-action-color-board-look/spec.md
 */
const fs = require('fs')
const path = require('path')

const css = fs.readFileSync(path.join(__dirname, '../../src/css/look-board.css'), 'utf8')
const selector = '.cn-look-board a.button-vue.cn-cell-renderer__next-action--bordered:not(.cn-look-nextcloud *):not(.vue-crumb *)'

function block(sel) {
	const at = css.indexOf(sel + ' {')
	expect(at).toBeGreaterThan(-1)
	return { at, body: css.slice(at, css.indexOf('}', at)) }
}

describe('CnCellRenderer bordered next-action under the board look', () => {
	it('reads --cn-next-action-color with the main ink as fallback', () => {
		const { body } = block(selector)
		expect(body).toMatch(/\n\tcolor: var\(--cn-next-action-color, var\(--color-main-text\)\);/)
		expect(body).toMatch(/--nldesign-component-link-color: var\(--cn-next-action-color, var\(--color-main-text\)\);/)
		expect(body).toMatch(/--nldesign-color-on-surface: var\(--cn-next-action-color, var\(--color-main-text\)\);/)
	})

	it('comes after the board link-button rule it outranks', () => {
		const board = block('.cn-look-board a.button-vue:not(.cn-look-nextcloud *):not(.vue-crumb *)')
		expect(block(selector).at).toBeGreaterThan(board.at)
	})
})
