/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A board dialog's footer sits flush under the body. NcDialog's scoped
 * `.dialog__actions[data-v-…]:not(:empty) { margin-block: 6px 12px }` weighs
 * (0,3,0) and loads after dialog.css, so a (0,3,0) override loses the tie and
 * the footer sits 6px low (cov-pw-d3, DqVolgendeStap: 26px under the last act,
 * board 20). jsdom applies no cascade, so the weight is asserted on the sheet.
 *
 * @spec openspec/changes/archive/2026-12-12-dialog-shell/specs/dialog-system/spec.md
 */
const fs = require('fs')
const path = require('path')

const css = fs.readFileSync(path.join(__dirname, '../../src/css/dialog.css'), 'utf8')

/**
 * Class-level weight (b in a,b,c) of a selector made of classes, attributes and pseudo-classes.
 *
 * @param {string} selector the selector
 * @return {number} number of classes, attributes and pseudo-classes
 */
function classWeight(selector) {
	const classes = (selector.match(/\.[\w-]+/g) || []).length
	const attrs = (selector.match(/\[[^\]]+\]/g) || []).length
	const pseudo = (selector.match(/:(?!not\()[\w-]+/g) || []).length
	return classes + attrs + pseudo
}

describe('dialog.css: board footer margin', () => {
	it('zeroes the footer margin with a rule heavier than NcDialog\'s scoped one', () => {
		const ncDialog = '.dialog__actions[data-v-8d0e57ee]:not(:empty)'
		const rules = [...css.matchAll(/([^{}]+)\{\s*margin:\s*0;\s*\}/g)]
			.map((m) => m[1].replace(/\/\*[\s\S]*?\*\//g, '').trim())
			.filter((sel) => /cn-dialog-board/.test(sel) && /\.dialog__actions$/.test(sel))
		expect(rules.length).toBeGreaterThan(0)
		const heaviest = Math.max(...rules.map(classWeight))
		expect(heaviest).toBeGreaterThan(classWeight(ncDialog))
	})
})
