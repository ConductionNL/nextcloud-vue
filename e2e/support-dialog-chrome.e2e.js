// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// The support dialog's chrome in both looks: the title starts under the
// window's top edge, the close button sits inside the corner, and no empty
// strip is left under the buttons. Box positions are browser behaviour.

import { expect, test } from '@playwright/test'

test.describe.configure({ timeout: 120_000 })

for (const look of ['nextcloud', 'board']) {
	test(`${look}: title and close sit inside the window, no strip under the buttons`, async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 800 })
		await page.goto(`/?l8=support-dialog-board&look=${look}`, { waitUntil: 'domcontentloaded', timeout: 90_000 })
		const container = page.locator('.modal-container')
		await expect(container).toBeVisible({ timeout: 60_000 })
		const box = await container.boundingBox()
		const title = await page.locator('.cn-dialog-header__title').boundingBox()
		const close = await page.locator('.cn-dialog-header__close').boundingBox()
		const buttons = await page.locator('.cn-support-dialog__actions').boundingBox()

		expect(title.y - box.y).toBeGreaterThanOrEqual(16)
		expect(close.y - box.y).toBeGreaterThanOrEqual(16)
		expect(box.x + box.width - (close.x + close.width)).toBeGreaterThanOrEqual(12)
		// The space under the buttons is one body padding, not two stacked.
		expect(box.y + box.height - (buttons.y + buttons.height)).toBeLessThanOrEqual(24)
	})
}
