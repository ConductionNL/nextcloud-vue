// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// @spec openspec/changes/layout-phone-width/specs/phone-width-layout/spec.md#requirement-forms-are-full-screen-at-phone-width
//
// At phone width a dialog takes the full width and its Save stays in view
// while the body scrolls. The Nextcloud look fills the screen; the board look
// is the board's bottom sheet (PqMobiel, dialog.css), full width up to the
// screen less the header. A desktop window is the control: the board dialog
// keeps its frame.

import { expect, test } from '@playwright/test'

test.describe.configure({ mode: 'serial', timeout: 120_000 })

/**
 * Open the one-scroll dialog harness in a look at a viewport size.
 *
 * @param {import('@playwright/test').Page} page The page.
 * @param {string} look nextcloud or board.
 * @param {number} width Viewport width.
 * @param {number} height Viewport height.
 * @return {Promise<object>} The dialog frame's box and the viewport.
 */
async function openDialog(page, look, width, height) {
	await page.setViewportSize({ width, height })
	await page.goto(`/?l8=dialog-one-scroll&look=${look}`, { waitUntil: 'domcontentloaded', timeout: 90_000 })
	await expect(page.getByTestId('one-scroll-tabs')).toBeVisible({ timeout: 60_000 })
	return page.locator('.modal-container').first().boundingBox()
}

for (const look of ['board', 'nextcloud']) {
	test(`the ${look} look takes a 360px phone's width and keeps Save in view while the body scrolls`, async ({ page }) => {
		const frame = await openDialog(page, look, 360, 740)
		expect(frame.x).toBeLessThanOrEqual(1)
		expect(frame.width).toBeGreaterThanOrEqual(359)
		const save = page.getByRole('button', { name: 'Save' })
		const before = await save.boundingBox()
		expect(before.y + before.height).toBeLessThanOrEqual(740)
		await page.locator('.dialog__content').evaluate((el) => {
			el.scrollTop = el.scrollHeight
		})
		await page.waitForTimeout(100)
		const after = await save.boundingBox()
		expect(Math.abs(after.y - before.y)).toBeLessThan(1)
		expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
	})
}

test('on a desktop window the board dialog keeps its frame, narrower than the window (control)', async ({ page }) => {
	const frame = await openDialog(page, 'board', 1280, 720)
	expect(frame.width).toBeLessThan(1000)
	expect(frame.x).toBeGreaterThan(100)
})
