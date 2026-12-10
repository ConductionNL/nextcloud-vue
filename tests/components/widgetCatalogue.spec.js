/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Registry gallery fields and widgetCatalogue() (shared-widget-gallery REQ-SWG-012, REQ-SWG-013).
 */

import { h } from 'vue'

const form = { name: 'F', render: () => h('div') }

/**
 * A fresh registry with these entries.
 *
 * @param {Record<string, object>} entries type → entry.
 * @return {object} The registry and catalogue modules.
 */
function load(entries = {}) {
	let mods
	jest.isolateModules(() => {
		const registry = require('../../src/components/CnWidgetGrid/dashboardWidgetRegistry.js')
		for (const key of Object.keys(registry.dashboardWidgetRegistry)) {
			delete registry.dashboardWidgetRegistry[key]
		}
		for (const [type, entry] of Object.entries(entries)) {
			registry.registerDashboardWidget(type, { renderer: form, defaultContent: {}, ...entry })
		}
		mods = { registry, widgetCatalogue: require('../../src/components/CnWidgetGrid/widgetCatalogue.js').widgetCatalogue }
	})
	return mods
}

describe('registry gallery fields', () => {
	it('reads the fields back', () => {
		const { registry } = load({
			markdown: { form, displayName: 'Text', kind: 'content', description: 'Formatted text', synonyms: ['tekst'], defaultSize: { gridWidth: 12, gridHeight: 2 } },
		})
		expect(registry.getWidgetTypeEntry('markdown')).toMatchObject({ kind: 'content', description: 'Formatted text', synonyms: ['tekst'], defaultSize: { gridWidth: 12, gridHeight: 2 } })
		expect(registry.widgetDefaultSize('markdown')).toEqual({ w: 12, h: 2 })
	})

	it('refuses a width beyond the grid and leaves the registry unchanged', () => {
		const { registry } = load()
		expect(() => registry.registerDashboardWidget('wide', { renderer: form, form, defaultSize: { gridWidth: 14, gridHeight: 2 } })).toThrow(/wide/)
		expect(registry.getWidgetTypeEntry('wide')).toBeNull()
	})
})

describe('widgetCatalogue', () => {
	const entries = {
		markdown: { form, displayName: 'Text', public: true, surfaces: ['portal-page'], sampleContent: { text: 'Hi' } },
		calendar: { form, displayName: 'Calendar', public: false, surfaces: ['portal-page', 'app-dashboard'] },
		mijnSteps: { form, displayName: 'Steps', public: true, surfaces: ['portal-mijn'] },
		bare: { form: null, displayName: 'Renderer only' },
		old: { form, displayName: 'Old widget', surfaces: ['app-dashboard'] },
	}

	it('a public host greys what it cannot mount and sorts it last', () => {
		const { widgetCatalogue } = load(entries)
		const cards = widgetCatalogue({ surface: 'portal-page', host: 'public' })
		expect(cards.map((c) => c.type)).toEqual(['markdown', 'calendar'])
		expect(cards[0].unavailable).toBeUndefined()
		expect(cards[1].unavailable).toEqual({ reason: 'Not on a public page' })
	})

	it('a widget of another surface is shown greyed, never left out', () => {
		const { widgetCatalogue } = load(entries)
		const cards = widgetCatalogue({ surface: 'portal-page', host: 'public', alsoFrom: ['portal-mijn'] })
		expect(cards.find((c) => c.type === 'mijnSteps').unavailable).toEqual({ reason: 'Not on a public page' })
		expect(widgetCatalogue({ surface: 'portal-page', alsoFrom: ['portal-mijn'] }).find((c) => c.type === 'mijnSteps').unavailable).toEqual({ reason: 'Not available here' })
	})

	it('offers no card for a type without a form, and an authenticated host marks nothing', () => {
		const { widgetCatalogue } = load(entries)
		const cards = widgetCatalogue({ surface: 'app-dashboard' })
		expect(cards.map((c) => c.type)).toEqual(['calendar', 'old'])
		expect(cards.every((c) => !c.unavailable)).toBe(true)
	})

	it('an older entry lists with kind content, its name as title and 4 by 3', () => {
		const { widgetCatalogue } = load(entries)
		expect(widgetCatalogue({ include: ['old'] })).toEqual([
			{ type: 'old', title: 'Old widget', line: '', kind: 'content', icon: '', synonyms: [], size: { w: 4, h: 3 }, miniature: 'old' },
		])
	})
})
