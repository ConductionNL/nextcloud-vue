// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// @spec openspec/changes/archive/2026-12-05-index-column-order-and-pinning/specs/index-page/spec.md#requirement-a-user-pins-columns-to-the-start-of-the-table
//
// A pinned column stays where it is while the table scrolls sideways; an
// unpinned one moves. jsdom computes no layout, so only a browser can measure
// it (the classes and offsets are covered in CnDataTablePinned.spec.js).

import { expect, test } from '@playwright/test'

/**
 * The left edge of the first body row's cell in column `index`.
 *
 * @param {import('@playwright/test').Locator} box The harness container.
 * @param {number} index Zero-based cell index in the row.
 * @return {Promise<number>} The cell's x in page pixels.
 */
async function cellX(box, index) {
	const bb = await box.locator('tbody tr').first().locator('td').nth(index).boundingBox()
	return bb.x
}

test('the pinned first column keeps its place while the table scrolls sideways', async ({ page }) => {
	await page.goto('/?dtscroll=1')
	const box = page.locator('[data-testid="dt-pinned"]')
	const scroller = box.locator('.cn-data-table__scroll')

	// Precondition: the table really overflows its box, else nothing moves.
	const overflow = await scroller.evaluate((el) => el.scrollWidth - el.clientWidth)
	expect(overflow).toBeGreaterThan(100)

	const pinnedBefore = await cellX(box, 0)
	const otherBefore = await cellX(box, 1)

	await scroller.evaluate((el) => {
		el.scrollLeft = 200
	})
	await expect.poll(() => scroller.evaluate((el) => el.scrollLeft)).toBeGreaterThan(150)

	expect(Math.abs((await cellX(box, 0)) - pinnedBefore)).toBeLessThan(1)
	expect(otherBefore - (await cellX(box, 1))).toBeGreaterThan(150)
})

test('without pinning the first column scrolls away (control)', async ({ page }) => {
	await page.goto('/?dtscroll=1')
	const box = page.locator('[data-testid="dt-overflowing"]')
	const scroller = box.locator('.cn-data-table__scroll')

	const before = await cellX(box, 0)
	await scroller.evaluate((el) => {
		el.scrollLeft = 200
	})
	await expect.poll(() => scroller.evaluate((el) => el.scrollLeft)).toBeGreaterThan(150)

	expect(before - (await cellX(box, 0))).toBeGreaterThan(150)
})
