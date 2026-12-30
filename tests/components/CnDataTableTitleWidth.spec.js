/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The title column is never capped below the shared cell cap: it takes at
 * least 200px and may grow to `--cn-table-cell-max-width`, so a row's name is
 * not cut while narrow chip columns beside it stand half empty. jsdom has no
 * layout, so the rule itself is asserted.
 */
import fs from 'fs'
import path from 'path'

const css = fs.readFileSync(path.resolve(__dirname, '../../src/css/table.css'), 'utf8')

/**
 * The declarations of one rule, by its exact selector.
 *
 * @param {string} selector The selector as written in table.css.
 * @return {string} The text between the braces.
 */
function rule(selector) {
	const start = css.indexOf(`\n${selector} {`)
	expect(start).toBeGreaterThan(-1)
	return css.slice(start, css.indexOf('}', start))
}

describe('CnDataTable title column width', () => {
	it.each(['.cn-table-col--title', '.tableColumnTitle'])('%s takes at least 200px and the shared cap', (selector) => {
		const body = rule(selector)
		expect(body).toMatch(/min-width: 200px/)
		expect(body).toMatch(/max-width: var\(--cn-table-cell-max-width, 22rem\)/)
		expect(body).not.toMatch(/max-width: 200px/)
	})
})
