/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A head label leaves its filter funnel room in the cell, so the next head cell
 * does not cover it (axe target-size). Read from the stylesheet text.
 *
 * @spec openspec/changes/head-funnel-keeps-its-target/specs/data-table/spec.md#requirement-a-head-filter-funnel-stays-inside-its-own-cell
 */
const fs = require('fs')
const path = require('path')

const css = fs.readFileSync(path.join(__dirname, '../../src/css/table.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

describe('table.css: a head filter funnel stays inside its own cell', () => {
	it.each([
		'.cn-data-table:not(.cn-data-table--fit) th .cn-table-header__sort:has(~ .cn-table-header__filter),',
		'.cn-data-table:not(.cn-data-table--fit) th > span:first-child:has(~ .cn-table-header__filter) {',
	])('caps %s at the cell less the funnel', (selector) => {
		const at = css.indexOf(selector)
		expect(at).toBeGreaterThan(-1)
		const body = css.slice(at, css.indexOf('}', at))
		expect(body).toContain('max-width: calc(100% - 26px);')
	})
})
