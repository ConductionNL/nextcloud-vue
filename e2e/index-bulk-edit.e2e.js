// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// Change a field on the selection strip (?l7=index-bulk-edit, harness
// l7/IndexBulkEdit.vue): select rows, preview the job, apply it and read the
// outcome panel.
//
// WHY PLAYWRIGHT: the claim is the whole path in a real browser: real row
// checkboxes, the real strip, the real dialog and outcome panel, and that the
// browser sends one bulk job rather than a save per row.
//
// @spec openspec/changes/index-bulk-edit-and-transitions/specs/index-page/spec.md#requirement-the-selection-strip-changes-one-field-on-every-selected-row

import { expect, test } from '@playwright/test'

test.describe.configure({ mode: 'serial', timeout: 120_000 })

const json = (body, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify(body) })

test('a clerk sets one owner on three publications as one previewed job', async ({ page }) => {
	const posts = []
	let state = 'previewed'
	const job = () => ({ id: 9, state, total: 3, processed: state === 'previewed' ? 0 : 3, counts: { applied: 2, skipped: 1, refused: 0, failed: 0 } })

	// Broadest first: Playwright checks the newest route first.
	await page.route('**/apps/openregister/**', (route) => route.fulfill(json({ results: [] })))
	await page.route('**/apps/openregister/api/bulk-actions', (route) => route.fulfill(json({ results: [{ id: 'openregister:set-properties' }], ceiling: 1000 })))
	await page.route('**/apps/openregister/api/bulk-jobs', (route) => {
		posts.push(route.request().postDataJSON())
		return route.fulfill(json(job(), 201))
	})
	await page.route('**/apps/openregister/api/bulk-jobs/9/commit', (route) => {
		state = 'completed'
		return route.fulfill(json(job()))
	})
	await page.route('**/apps/openregister/api/bulk-jobs/9', (route) => route.fulfill(json(job())))
	await page.route('**/apps/openregister/api/bulk-jobs/9/members**', (route) => route.fulfill(json({
		results: [{ id: 1, objectUuid: 'p-3', outcome: 'skipped', reason: 'Already carries this owner' }],
		total: 1,
	})))

	await page.goto('/?l7=index-bulk-edit', { waitUntil: 'domcontentloaded', timeout: 90_000 })
	const root = page.locator('[data-testid="index-bulk-edit"]')
	await root.locator('tbody tr').first().waitFor({ state: 'visible', timeout: 60_000 })

	// Tick the three rows through the header checkbox.
	await root.locator('thead input[type="checkbox"]').first().check({ force: true })
	const strip = root.locator('[data-testid="cn-selection-strip"]')
	await expect(strip).toBeVisible()
	await strip.locator('[data-testid="cn-bulk-action-edit-field"]').click()

	const dialog = page.locator('[data-testid="cn-bulk-edit-dialog"]')
	await expect(dialog).toBeVisible({ timeout: 30_000 })
	await expect(dialog).toContainText('3 selected items')
	await expect(dialog.locator('[data-testid="cn-bulk-edit-field"] option')).toHaveText(['Eigenaar'])
	await dialog.locator('[data-testid="cn-bulk-edit-value"] input').fill('Team Ruimte')
	await page.locator('[data-testid="cn-bulk-edit-preview"]').click()

	const panel = page.locator('[data-testid="cn-bulk-edit-job"]')
	await expect(panel).toContainText('Nothing has been written yet')
	expect(posts).toEqual([{
		action: 'openregister:set-properties',
		parameters: { properties: { owner: 'Team Ruimte' } },
		selection: { ids: ['p-1', 'p-2', 'p-3'] },
		register: 4,
		schema: 21,
	}])

	await panel.locator('[data-testid="bulk-job-commit"]').click()
	await expect(panel.locator('[data-testid="bulk-job-state"]')).toContainText('Finished')
	await panel.locator('[data-testid="bulk-job-count-skipped"]').click()
	await expect(panel.locator('[data-testid="bulk-job-rows"]')).toContainText('Already carries this owner')
	expect(posts, 'one job, never a save per row').toHaveLength(1)
})
