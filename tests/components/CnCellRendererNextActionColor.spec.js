/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The bordered next-action button reads its label colour from
 * --cn-next-action-color, with today's main text colour as the fallback.
 *
 * @spec openspec/changes/next-action-color/specs/next-action-color/spec.md
 */
const fs = require('fs')
const path = require('path')

const source = fs.readFileSync(path.resolve(__dirname, '../../src/components/CnCellRenderer/CnCellRenderer.vue'), 'utf8')

/**
 * The declarations of the bordered next-action button rule.
 *
 * @return {string} the rule body
 */
function borderedRule() {
	const start = source.indexOf('.cn-cell-renderer__next-action--bordered.button-vue {')
	return source.slice(start, source.indexOf('}', start))
}

describe('CnCellRenderer next-action colour', () => {
	it('reads --cn-next-action-color with the main text colour as fallback', () => {
		expect(borderedRule()).toContain('color: var(--cn-next-action-color, var(--color-main-text));')
	})

	it('keeps the border variable with its default', () => {
		expect(borderedRule()).toContain('var(--cn-next-action-border-color, var(--color-border-dark))')
	})
})
