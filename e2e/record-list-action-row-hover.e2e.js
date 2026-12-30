// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// A record-list row that ends in an action ("Your teams' queue", dossiq#5297)
// reacts to the pointer as other rows do: the row takes the hover ground, the
// whole row opens the record, and the action button stays its own target.
//
// WHY PLAYWRIGHT: hover grounds and hit targets are layout, which jsdom does
// not compute.

import { expect, test } from '@playwright/test'

test.describe.configure({ mode: 'serial', timeout: 120_000 })

test('an action row has a hover ground, opens from anywhere, and keeps its button', async ({ page }) => {
	await page.route('**/apps/openregister/api/objects/dossiq/queue**', (route) => route.fulfill({
		status: 200,
		contentType: 'application/json',
		body: JSON.stringify({ results: [
			{ id: 'q-1', title: 'Team Vergunningen', team: '12 open cases', url: 'https://example.org/queue/q-1' },
		], total: 1 }),
	}))
	await page.goto('/?l6=record-list-action-row-hover', { waitUntil: 'domcontentloaded', timeout: 90_000 })
	const row = page.locator('.cn-record-list__row--action').first()
	await row.waitFor({ state: 'visible', timeout: 60_000 })

	const before = await row.evaluate((el) => getComputedStyle(el).backgroundColor)
	// The title link covers the row, so the pointer goes to the meta line's place.
	const meta = await page.locator('.cn-record-list__meta').first().boundingBox()
	await page.mouse.move(meta.x + meta.width / 2, meta.y + meta.height / 2)
	const after = await row.evaluate((el) => getComputedStyle(el).backgroundColor)
	expect(after).not.toBe(before)

	const hits = await page.evaluate(() => {
		const at = (el) => {
			const b = el.getBoundingClientRect()
			return document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)
		}
		const meta = document.querySelector('.cn-record-list__meta')
		const action = document.querySelector('.cn-record-list__row--action .cn-record-list__action')
		return {
			meta: at(meta)?.closest('a')?.getAttribute('href') || null,
			action: at(action) === action || action.contains(at(action)),
		}
	})
	expect(hits.meta).toBe('https://example.org/queue/q-1')
	expect(hits.action).toBe(true)
})
