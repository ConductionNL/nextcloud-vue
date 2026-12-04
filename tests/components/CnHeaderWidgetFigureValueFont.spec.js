/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A header figure's number takes --cn-header-figure-value-font-family and
 * --cn-header-figure-value-line-height; unset, it renders as before.
 *
 * @spec openspec/changes/header-figure-value-font/specs/header-figure-value-font/spec.md
 */
import { readFileSync } from 'fs'
import { join } from 'path'

const sfc = readFileSync(join(__dirname, '../../src/components/CnHeaderWidget/CnHeaderWidget.vue'), 'utf8')
const css = readFileSync(join(__dirname, '../../src/css/kpi-card.css'), 'utf8')

function rule(source, selector) {
	const start = source.indexOf(`${selector} {`)
	return start === -1 ? null : source.slice(start, source.indexOf('}', start))
}

describe('CnHeaderWidget figure value font', () => {
	it('reads the font family variable, inheriting by default', () => {
		expect(rule(sfc, '.cn-header-widget__figure :deep(.cn-kpi-card__value)'))
			.toContain('font-family: var(--cn-header-figure-value-font-family, inherit)')
	})

	it('hands the line-height variable to the tile without a fallback of its own', () => {
		expect(rule(sfc, '.cn-header-widget__figure'))
			.toContain('--cn-kpi-stacked-value-line-height: var(--cn-header-figure-value-line-height);')
	})

	it('keeps the stacked and board line-heights as defaults', () => {
		expect(rule(css, '.cn-kpi-card--stacked .cn-kpi-card__value'))
			.toContain('line-height: var(--cn-kpi-stacked-value-line-height, 1);')
		expect(rule(css, '.cn-kpi-card--board.cn-kpi-card--stacked .cn-kpi-card__value'))
			.toContain('line-height: var(--cn-kpi-stacked-value-line-height, 1.1);')
	})
})
