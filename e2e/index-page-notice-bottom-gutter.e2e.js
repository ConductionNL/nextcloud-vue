// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// dossiq#5305: a notice under the list (`notice.placement: 'page'`, "Assigned
// to me") keeps the page's own bottom padding under it when the page
// scrolls (20px, 24px in the board look's content padding), instead of
// touching the bottom of the page. ScreensIndexHarness.vue
// (?screensindex=table&notice=1&h=<px>), in a scroll container as
// #app-content is.

import { expect, test } from '@playwright/test'

test.describe.configure({ timeout: 180_000 })

for (const look of ['board', 'plain']) {
	test(`${look} look: the page's bottom padding between the notice and the end of the scrolled page`, async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 900 })
		const query = `?screensindex=table&notice=1&h=360&w=1200${look === 'plain' ? '&plain=1' : ''}`
		await page.goto('/' + query, { waitUntil: 'domcontentloaded', timeout: 120_000 })
		const box = page.locator('[data-testid="screensindex-box"]')
		await expect(box.locator('[data-testid="cn-index-page-notice"]')).toBeVisible({ timeout: 120_000 })
		await page.waitForTimeout(300)
		const m = await box.evaluate((root) => {
			root.scrollTop = root.scrollHeight
			const notice = root.querySelector('[data-testid="cn-index-page-notice"]').getBoundingClientRect()
			const end = root.getBoundingClientRect().top + root.clientHeight
			const gutter = parseFloat(getComputedStyle(root.querySelector('.cn-index-page')).paddingBlockEnd)
			return { gap: Math.round(end - notice.bottom), gutter: Math.round(gutter), scrolls: root.scrollHeight > root.clientHeight }
		})
		expect(m.scrolls).toBe(true)
		expect(m.gutter).toBeGreaterThan(0)
		expect(m.gap).toBe(m.gutter)
	})
}
