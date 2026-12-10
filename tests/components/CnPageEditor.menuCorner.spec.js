/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The widget menu sits in the cell's top corner (board PtPage, LpEdit). NcActions
 * ships `.action-item { position: relative }` with the same weight and loads
 * later, so the corner rule needs the cell class too, or the menu drops into
 * flow above the widget and pushes it out of its cell.
 */

const fs = require('fs')
const path = require('path')

describe('CnPageEditor widget menu corner', () => {
	const source = fs.readFileSync(path.resolve(__dirname, '../../src/components/CnPageEditor/CnPageEditor.vue'), 'utf8')
	const style = source.slice(source.indexOf('<style'))

	it('places the menu with a rule that outweighs NcActions\' own position', () => {
		const rule = style.match(/([^{}]*\.cn-page-editor__menu[^{}]*)\{([^}]*)\}/)
		expect(rule).not.toBeNull()
		expect(rule[1]).toContain('.cn-page-editor__cell > .cn-page-editor__menu')
		expect(rule[2]).toMatch(/position:\s*absolute/)
	})
})
