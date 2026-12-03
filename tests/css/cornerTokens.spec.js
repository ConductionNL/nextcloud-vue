/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A square theme squares every card family and every tab (Ruben's KVK-movie
 * review, 3 Dec 2026: widget cards, case tabs and their panels, case cards and
 * the "What now?" card stayed rounded under the square kvk set). Each surface
 * reads `--cn-surface-radius`, each tab `--cn-tab-radius`, and falls back to
 * its own Nextcloud radius when the theme sets neither. Read from the sources.
 */
const fs = require('fs')
const path = require('path')

const read = (rel) => fs.readFileSync(path.join(__dirname, '../../src', rel), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

/** Every `border-radius` declaration in a source, comments dropped. */
const radii = (rel) => read(rel).match(/border-radius:[^;]+;/g) || []

describe('corner tokens', () => {
	it.each([
		['components/CnWidgetWrapper/CnWidgetWrapper.vue', 'var(--cn-widget-radius, var(--cn-surface-radius, var(--border-radius-large, 8px)))'],
		['components/CnWidgetWrapper/CnWidgetWrapper.vue', 'var(--cn-widget-radius, var(--cn-surface-radius, var(--border-radius-container-large, 16px)))'],
		['components/CnDetailCard/CnDetailCard.vue', 'var(--cn-surface-radius, var(--border-radius-large, 12px))'],
		['components/CnCard/CnCard.vue', 'var(--cn-surface-radius, var(--border-radius-large))'],
		['components/CnObjectCard/CnObjectCard.vue', 'var(--cn-surface-radius, var(--border-radius-large, 10px))'],
		['components/CnItemCard/CnItemCard.vue', 'var(--cn-surface-radius, var(--border-radius-large, 10px))'],
		['components/CnNextStepCard/CnNextStepCard.vue', 'var(--cn-surface-radius, var(--border-radius-large))'],
		['components/CnTabsWidget/CnTabsWidget.vue', 'var(--cn-surface-radius, var(--border-radius-large))'],
		['css/detail-page.css', 'var(--cn-detail-header-card-radius, var(--cn-surface-radius, 12px))'],
	])('%s rounds a surface by --cn-surface-radius', (file, value) => {
		expect(radii(file).some((d) => d.includes(value))).toBe(true)
	})

	it('a KPI tile follows the surface radius unless the theme names its own', () => {
		expect(read('css/kpi-card.css')).toContain('--cn-kpi-radius: var(--cn-surface-radius, var(--border-radius-large, 10px));')
	})

	it('every rounded tab of CnTabs reads --cn-tab-radius', () => {
		const rounded = radii('components/CnTabs/CnTabs.vue')
			.filter((d) => d.includes('--border-radius-large') || d.includes('--border-radius-element') || d.includes('--border-radius-container'))
		expect(rounded.length).toBeGreaterThanOrEqual(3)
		rounded.forEach((d) => expect(d).toContain('var(--cn-tab-radius,'))
	})

	it('the tabs widget panel keeps no hard-coded rounded corner', () => {
		const panel = radii('components/CnTabsWidget/CnTabsWidget.vue').filter((d) => d.includes('--border-radius-large'))
		panel.forEach((d) => expect(d).toMatch(/var\(--cn-surface-radius, var\(--border-radius-large\)\)/))
	})
})
