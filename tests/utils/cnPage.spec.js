/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * cnPage v1: the one page JSON of every widget builder (hydra change
 * shared-page-editor-kit, requirement "One page JSON").
 */

import { cnPageProblems, fromCnPage, migrateCnPages, toCnPage } from '../../src/utils/cnPage.js'

const launchpadPlacements = [
	{ id: 7, widgetId: 'text', gridX: 0, gridY: 0, gridWidth: 6, gridHeight: 3, content: { text: 'Hallo' }, showTitle: true, styleConfig: { border: 'none' } },
	{ id: 8, widgetId: 'weather_status', gridX: 6, gridY: 0, gridWidth: 6, gridHeight: 3 },
]

const portalWidgets = [
	{ id: 'hero', widgetKey: 'nl-hero', slot: 'body', gridX: 0, gridY: 0, gridWidth: 12, gridHeight: 4, props: { title: 'Welkom' } },
	{ id: 'list', type: 'object-list', gridX: 0, gridY: 4, gridWidth: 12, gridHeight: 6, props: {} },
]

describe('cnPage v1', () => {
	it('reads a launchpad dashboard into the shared shape', () => {
		const page = toCnPage(launchpadPlacements, 'launchpad')
		expect(page.version).toBe(1)
		expect(page.columns).toBe(12)
		expect(page.widgets[0]).toMatchObject({ id: 7, type: 'text', gridX: 0, gridY: 0, gridWidth: 6, gridHeight: 3, content: { text: 'Hallo' }, showTitle: true })
		expect(page.widgets[0].widgetId).toBeUndefined()
		expect(page.widgets[1].content).toEqual({})
	})

	it('round-trips every format losslessly', () => {
		expect(fromCnPage(toCnPage(launchpadPlacements, 'launchpad'), 'launchpad')).toEqual(launchpadPlacements)
		expect(fromCnPage(toCnPage(portalWidgets, 'manifest-v2'), 'manifest-v2')).toEqual(portalWidgets)
		const shared = { version: 1, columns: 8, widgets: [{ id: 'a', type: 'text', gridX: 0, gridY: 0, gridWidth: 4, gridHeight: 2, content: { text: 'x' } }] }
		expect(toCnPage(shared, 'cnPage')).toEqual(shared)
	})

	it('moves a launchpad dashboard onto a portal page', () => {
		const widgets = fromCnPage(toCnPage(launchpadPlacements, 'launchpad'), 'manifest-v2')
		expect(widgets[0]).toMatchObject({ id: 7, widgetKey: 'text', gridX: 0, gridY: 0, gridWidth: 6, gridHeight: 3, props: { text: 'Hallo' } })
		expect(widgets[0].content).toBeUndefined()
		expect(widgets[0]._from).toBeUndefined()
	})

	it('does not share objects with the stored page', () => {
		const page = toCnPage(launchpadPlacements, 'launchpad')
		page.widgets[0].content.text = 'changed'
		expect(launchpadPlacements[0].content.text).toBe('Hallo')
	})

	it('refuses an unknown format', () => {
		expect(() => toCnPage([], 'wordpress')).toThrow(/unknown page format/)
	})

	it('names what is wrong with a page', () => {
		const page = toCnPage([{ id: 'a', gridX: 10, gridWidth: 4 }, { id: 'a', widgetId: 'text' }], 'launchpad')
		const problems = cnPageProblems(page)
		expect(problems).toContain('widget a has no type')
		expect(problems).toContain('widget a does not fit in 12 columns')
		expect(problems).toContain('widget a appears twice')
	})

	it('migrates with a dry run first and never writes a broken page', () => {
		const pages = [
			{ id: 'home', widgets: launchpadPlacements },
			{ id: 'broken', widgets: [{ id: 1, gridX: 0, gridWidth: 4 }] },
		]
		const dry = migrateCnPages(pages, 'launchpad')
		expect(dry.dryRun).toBe(true)
		expect(dry.pages.map((p) => [p.id, p.ok, p.widgets, p.page])).toEqual([['home', true, 2, null], ['broken', false, 1, null]])
		const real = migrateCnPages(pages, 'launchpad', { dryRun: false })
		expect(real.pages[0].page.widgets).toHaveLength(2)
		expect(real.pages[1].page).toBeNull()
	})
})
