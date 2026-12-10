/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * One page moved between the three widget builders through cnPage v1 (hydra
 * change shared-page-editor-kit, task 5.3): a launchpad dashboard becomes a
 * portaliq site page (`manifest-v2`), that page becomes a buildiq dashboard
 * (`manifest-dashboard`), and the buildiq dashboard comes back to launchpad
 * with every widget's type, place, size and settings unchanged.
 */

import { cnPageProblems, fromCnPage, toCnPage } from '../../src/utils/cnPage.js'

// A launchpad dashboard as `/api/dashboards` stores its placements.
const launchpad = [
	{ id: 'welcome', widgetId: 'text', gridX: 0, gridY: 0, gridWidth: 8, gridHeight: 3, content: { text: 'Goedemorgen' } },
	{ id: 'today', widgetId: 'week-strip', gridX: 8, gridY: 0, gridWidth: 4, gridHeight: 3, content: { dateField: 'start', days: 7 } },
	{ id: 'cases', widgetId: 'object-list', gridX: 0, gridY: 3, gridWidth: 12, gridHeight: 6, content: { register: 'zaken', schema: 'zaak', limit: 10 } },
	{ id: 'figures', widgetId: 'stats-block', gridX: 0, gridY: 9, gridWidth: 6, gridHeight: 2, content: {} },
]

/**
 * @param {Array<object>} widgets cnPage widgets.
 * @return {Array<object>} What a reader sees of each: type, place, size, settings.
 */
function seen(widgets) {
	return widgets.map(({ id, type, gridX, gridY, gridWidth, gridHeight, content }) => ({ id, type, gridX, gridY, gridWidth, gridHeight, content }))
}

describe('one page through launchpad, portaliq and buildiq', () => {
	const start = toCnPage(launchpad, 'launchpad')

	it('is a sound cnPage in every app', () => {
		expect(cnPageProblems(start)).toEqual([])
		const portal = toCnPage(fromCnPage(start, 'manifest-v2'), 'manifest-v2')
		expect(cnPageProblems(portal)).toEqual([])
		const buildiq = toCnPage(fromCnPage(portal, 'manifest-dashboard'), 'manifest-dashboard')
		expect(cnPageProblems(buildiq)).toEqual([])
	})

	it('lands on a portaliq site page in its stored shape', () => {
		const stored = fromCnPage(start, 'manifest-v2')
		expect(stored[0]).toEqual({ id: 'welcome', widgetKey: 'text', gridX: 0, gridY: 0, gridWidth: 8, gridHeight: 3, props: { text: 'Goedemorgen' } })
		expect(stored.every((widget) => widget.widgetId === undefined && widget.content === undefined)).toBe(true)
	})

	it('lands on a buildiq dashboard as one definition and one layout item per widget', () => {
		const portal = toCnPage(fromCnPage(start, 'manifest-v2'), 'manifest-v2')
		const stored = fromCnPage(portal, 'manifest-dashboard')
		expect(stored.widgets.map((def) => [def.id, def.type])).toEqual([['welcome', 'text'], ['today', 'week-strip'], ['cases', 'object-list'], ['figures', 'stats-block']])
		expect(stored.widgets[2].content).toEqual({ register: 'zaken', schema: 'zaak', limit: 10 })
		expect(stored.layout.map((item) => [item.widgetId, item.gridX, item.gridY, item.gridWidth, item.gridHeight])).toEqual([
			['welcome', 0, 0, 8, 3],
			['today', 8, 0, 4, 3],
			['cases', 0, 3, 12, 6],
			['figures', 0, 9, 6, 2],
		])
	})

	it('comes back to launchpad unchanged', () => {
		const portal = toCnPage(fromCnPage(start, 'manifest-v2'), 'manifest-v2')
		const buildiq = toCnPage(fromCnPage(portal, 'manifest-dashboard'), 'manifest-dashboard')
		expect(seen(buildiq.widgets)).toEqual(seen(start.widgets))
		const back = fromCnPage(toCnPage(fromCnPage(buildiq, 'launchpad'), 'launchpad'), 'launchpad')
		expect(back).toEqual(launchpad)
	})

	it('keeps a move made in one app when the page goes to the next', () => {
		const portal = toCnPage(fromCnPage(start, 'manifest-v2'), 'manifest-v2')
		portal.widgets[3].gridX = 6
		portal.widgets[3].gridY = 3
		portal.widgets[2].gridY = 5
		const buildiq = toCnPage(fromCnPage(portal, 'manifest-dashboard'), 'manifest-dashboard')
		const back = fromCnPage(buildiq, 'launchpad')
		expect(back.find((widget) => widget.id === 'figures')).toMatchObject({ gridX: 6, gridY: 3, gridWidth: 6, gridHeight: 2, widgetId: 'stats-block' })
		expect(back.find((widget) => widget.id === 'cases')).toMatchObject({ gridY: 5, content: { register: 'zaken', schema: 'zaak', limit: 10 } })
	})
})
