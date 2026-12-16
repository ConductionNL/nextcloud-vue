/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The layout panel and the walkthrough card shade with the theme's backdrop
 * ink, not the text colour, so their shadows stay dark in a dark theme
 * (dossiq#5307). jsdom draws no layout, so the rules are read as text.
 *
 * @spec openspec/specs/board-modal-backdrop/spec.md#requirement-a-dark-theme-shades-and-warns-on-dark-grounds
 */
const fs = require('fs')
const path = require('path')

function read(rel) {
	return fs.readFileSync(path.join(__dirname, '../../src/components', rel), 'utf8')
		.replace(/\/\*[\s\S]*?\*\//g, '')
}

describe('panel shadows in a dark theme', () => {
	it.each([
		['CnDashboardLayoutPanel/CnDashboardLayoutPanel.vue', '0 12px 40px', 18],
		['CnWalkthrough/CnWalkthrough.vue', '0 16px 48px', 28],
	])('%s shades with --cn-backdrop-ink', (file, offset, pct) => {
		const sfc = read(file)
		expect(sfc).toContain(`box-shadow: ${offset} color-mix(in srgb, var(--cn-backdrop-ink, var(--color-main-text)) ${pct}%, transparent);`)
	})

	it.each([
		'CnDashboardLayoutPanel/CnDashboardLayoutPanel.vue',
		'CnWalkthrough/CnWalkthrough.vue',
	])('%s builds no shadow from the bare text colour', (file) => {
		expect(read(file)).not.toMatch(/box-shadow:[^;]*color-mix\(in srgb, var\(--color-main-text\)/)
	})
})
