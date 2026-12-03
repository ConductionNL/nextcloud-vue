/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A header figure's note or caption with a colour variant keeps that colour;
 * the header's muted rule covers only lines without a variant.
 *
 * @spec openspec/changes/header-figure-note-variant/specs/header-figure-note-variant/spec.md
 */
import { readFileSync } from 'fs'
import { join } from 'path'

const sfc = readFileSync(join(__dirname, '../../src/components/CnHeaderWidget/CnHeaderWidget.vue'), 'utf8')

function rule(selector) {
	const start = sfc.indexOf(`${selector} {`)
	return start === -1 ? null : sfc.slice(start, sfc.indexOf('}', start))
}

describe('CnHeaderWidget figure note variant', () => {
	it('mutes only caption lines without a variant', () => {
		const muted = rule(".cn-header-widget__figure :deep(.cn-kpi-card__caption-line:not([class*='cn-kpi-card__label--']))")
		expect(muted).toContain('color: var(--color-text-maxcontrast)')
	})

	it('keeps every caption line at weight 400 without forcing a colour', () => {
		const all = rule('.cn-header-widget__figure :deep(.cn-kpi-card__caption-line)')
		expect(all).toContain('font-weight: 400')
		expect(all).not.toContain('color:')
	})
})
