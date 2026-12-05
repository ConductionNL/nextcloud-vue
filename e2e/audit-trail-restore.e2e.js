// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// Restore a version from the History tab (audit-trail-restore-version task 4),
// in a browser: open an earlier entry, restore it, confirm; the revert route
// gets that entry's id, the page shows the restored value and the list reads
// again with the restore as its new top entry.

import { expect, test } from '@playwright/test'

const PAGE = '/?auditrestore=1'
const CREATED = { id: 1, action: 'create', created: '2026-12-01T09:00:00+00:00', userName: 'Ines de Vries', changed: { title: { old: null, new: 'Kerkstraat 1' } } }
const UPDATED = { id: 2, action: 'update', created: '2026-12-03T10:00:00+00:00', userName: 'Pieter Jansen', changed: { title: { old: 'Kerkstraat 1', new: 'Kerkstraat 2' } } }
const RESTORED = { id: 3, action: 'update', created: '2026-12-05T11:00:00+00:00', userName: 'Ines de Vries', changed: { title: { old: 'Kerkstraat 2', new: 'Kerkstraat 1' } } }

test.describe('restore a version from the history', () => {
	test('restores an earlier entry and lists the restore on top', async ({ page }) => {
		let entries = [UPDATED, CREATED]
		const reverts = []
		await page.route('**/objects/adressen/adres/adr-1/audit-trails**', (route) => route.fulfill({
			contentType: 'application/json',
			body: JSON.stringify({ results: entries, total: entries.length }),
		}))
		await page.route('**/objects/adressen/adres/adr-1/revert', (route) => {
			reverts.push({ method: route.request().method(), body: JSON.parse(route.request().postData() || '{}') })
			entries = [RESTORED, UPDATED, CREATED]
			return route.fulfill({
				contentType: 'application/json',
				body: JSON.stringify({ id: 'adr-1', title: 'Kerkstraat 1', '@self': { id: 'adr-1', actions: ['read', 'update'] } }),
			})
		})
		await page.goto(PAGE)
		await expect(page.getByTestId('ar-title')).toHaveText('Kerkstraat 2')

		const rows = page.locator('.cn-audit-entry')
		await expect(rows).toHaveCount(2)
		// Open the oldest entry (the create) and restore to it.
		await rows.nth(1).locator('.list-item').first().click()
		await page.getByTestId('cn-audit-restore').click()
		const dialog = page.getByRole('dialog')
		await expect(dialog).toBeVisible()
		await dialog.getByRole('button', { name: /restore/i }).last().click()

		await expect(page.getByTestId('ar-title')).toHaveText('Kerkstraat 1')
		expect(reverts).toEqual([{ method: 'POST', body: { auditTrailId: 1 } }])
		await expect(rows).toHaveCount(3)
		await expect(rows.first()).toContainText('Ines de Vries')
	})
})
