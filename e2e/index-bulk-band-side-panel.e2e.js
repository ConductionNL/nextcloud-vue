// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// dossiq#5312: on a page with a side panel (DqTeamwachtrij) the bulk band is
// its own row between the toolbar and the list, in the list's column, 20px
// above the card. It used to fall into the grid's catch-all area and land
// over the list. ScreensIndexHarness.vue (?screensindex=table&wq=1&band=1).

import { expect, test } from '@playwright/test'

test.describe.configure({ mode: 'serial', timeout: 180_000 })

/**
 * Open the work-queue scenario and read where the band, the toolbar, the list and the side panel sit.
 *
 * @param {import('@playwright/test').Page} page The page.
 * @param {string} query The harness query.
 * @return {Promise<object>} The boxes.
 */
async function measure(page, query) {
	await page.setViewportSize({ width: 1440, height: 1000 })
	await page.goto('/' + query, { waitUntil: 'domcontentloaded', timeout: 120_000 })
	const box = page.locator('[data-testid="screensindex-box"]')
	await expect(box.locator('[data-testid="cn-bulk-band"]')).toBeVisible({ timeout: 120_000 })
	await page.waitForTimeout(300)
	return box.evaluate((root) => {
		const rect = (selector) => {
			const el = root.querySelector(selector)
			if (!el) {
				return null
			}
			const r = el.getBoundingClientRect()
			return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right) }
		}
		return {
			band: rect('[data-testid="cn-bulk-band"]'),
			bar: rect('.cn-index-page > .cn-actions-bar'),
			body: rect('.cn-index-page__body'),
			side: rect('.cn-index-page__side-panel'),
		}
	})
}

test.describe('index page with a side panel: the bulk band', () => {
	test('sits under the toolbar and 20px above the list, in the list column', async ({ page }) => {
		const m = await measure(page, '?screensindex=table&wq=1&band=1&w=1176')
		expect(m.band.top).toBeGreaterThanOrEqual(m.bar.bottom)
		expect(m.body.top - m.band.bottom).toBe(20)
		expect(m.band.left).toBe(m.body.left)
		expect(m.band.right).toBeLessThanOrEqual(m.side.left)
	})

	test('below 1024px it stays between the toolbar and the list', async ({ page }) => {
		await page.setViewportSize({ width: 900, height: 1000 })
		const m = await measure(page, '?screensindex=table&wq=1&band=1&w=860')
		expect(m.band.top).toBeGreaterThanOrEqual(m.bar.bottom)
		expect(m.body.top).toBeGreaterThan(m.band.bottom)
	})
})
