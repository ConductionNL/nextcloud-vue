// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// A case detail page's Flow runs widget lists the case's own runs and its run
// history (cn-flow-runs-widget-subject task 7.3), in a browser. The placement
// binds `subject: '@objectId'`; the page's object context is the case. The
// routes below play OpenRegister's two reads (flow-runs-subject-scope): each
// answers only the runs of the subject the request names, so a widget that
// forwarded no subject, or the wrong one, would list another case's runs.
//
// Spec scenarios covered:
//  - @e2e the case detail widget lists only the case's own runs
//  - @e2e a finished flow appears in the case detail's run history

import { expect, test } from '@playwright/test'

const PAGE = '/?flowrunssubject=1'
const CASE = 'case-0412'
const OTHER = 'case-0599'
const NOW = new Date().toISOString()

const ACTIVE = [
	{ uuid: 'run-1', flowName: 'Bezwaar advies', status: 'running', subject: CASE, started: NOW },
	{ uuid: 'run-2', flowName: 'Ontvangstbevestiging', status: 'running', subject: OTHER, started: NOW },
]
const COMPLETED = [
	{ uuid: 'run-3', flowName: 'Termijn bewaken', status: 'completed', subject: CASE, started: NOW, finished: NOW },
	{ uuid: 'run-4', flowName: 'Besluit verzenden', status: 'completed', subject: OTHER, started: NOW, finished: NOW },
]

/**
 * Answer a run read the way OpenRegister does: only the named subject's runs.
 *
 * @param {object[]} runs The runs the instance holds.
 * @param {object[]} seen Collects each request's query parameters.
 * @return {(route: import("@playwright/test").Route) => Promise<void>} A route handler.
 */
function serve(runs, seen) {
	return (route) => {
		const url = new URL(route.request().url())
		const params = Object.fromEntries(url.searchParams.entries())
		seen.push(params)
		const results = runs.filter((run) => run.subject === params.subject)
		return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ results, total: results.length }) })
	}
}

test.describe('the case detail flow runs widget', () => {
	test('lists only the case\'s own runs', async ({ page }) => {
		const active = []
		const completed = []
		await page.route('**/apps/openregister/api/flow-runs/active**', serve(ACTIVE, active))
		await page.route('**/apps/openregister/api/flow-runs/completed**', serve(COMPLETED, completed))
		await page.goto(PAGE)

		const widget = page.getByTestId('frs-widget')
		await expect(widget).toContainText('Bezwaar advies')
		await expect(widget).not.toContainText('Ontvangstbevestiging')
		await expect(widget).not.toContainText('Besluit verzenden')
		// The page's object id travelled as the subject on both reads, never the literal token.
		expect(active.length).toBeGreaterThan(0)
		expect(completed.length).toBeGreaterThan(0)
		expect(active.every((params) => params.subject === CASE)).toBe(true)
		expect(completed.every((params) => params.subject === CASE)).toBe(true)
	})

	test('a finished flow appears in the run history', async ({ page }) => {
		await page.route('**/apps/openregister/api/flow-runs/active**', serve(ACTIVE, []))
		await page.route('**/apps/openregister/api/flow-runs/completed**', serve(COMPLETED, []))
		await page.goto(PAGE)

		const widget = page.getByTestId('frs-widget')
		await expect(widget.locator('.cn-flow-runs-widget__history-title')).toBeVisible()
		const history = widget.locator('.cn-flow-runs-widget__row--terminal')
		await expect(history).toHaveCount(1)
		await expect(history.first()).toContainText('Termijn bewaken')
		await expect(history.first()).toHaveAttribute('data-status', 'completed')
		// The live run stays out of the history section.
		await expect(history).not.toContainText('Bezwaar advies')
		const live = widget.locator('.cn-flow-runs-widget__row:not(.cn-flow-runs-widget__row--terminal)')
		await expect(live).toHaveCount(1)
		await expect(live.first()).toContainText('Bezwaar advies')
	})
})
