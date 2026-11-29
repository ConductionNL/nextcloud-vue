// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// A dialog scrolls once, in its body (dialog shell): the
// header with its tabs and the footer stay put, and an inline icon grid wraps
// instead of scrolling on its own, in both looks.
//
// WHY PLAYWRIGHT: which element scrolls, and where a sticky head ends up, is
// layout, which jsdom does not do.

import { expect, test } from '@playwright/test'

test.describe.configure({ mode: 'serial', timeout: 120_000 })

/**
 * Every element inside the dialog that can scroll: overflow set to auto or
 * scroll on an axis where its content is larger than its box.
 *
 * @param {import('@playwright/test').Page} page The page.
 * @return {Promise<string[]>} The scrolling elements' class names.
 */
function scrollers(page) {
	return page.evaluate(() => {
		const dialog = document.querySelector('[role="dialog"]')
		return [dialog, ...dialog.querySelectorAll('*')].filter((el) => {
			const style = getComputedStyle(el)
			const y = /(auto|scroll)/.test(style.overflowY) && el.scrollHeight > el.clientHeight + 1
			const x = /(auto|scroll)/.test(style.overflowX) && el.scrollWidth > el.clientWidth + 1
			return x || y
		}).map((el) => el.className.toString())
	})
}

for (const look of ['nextcloud', 'board']) {
	test(`the ${look} look scrolls the body alone, the head and footer stay put`, async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 720 })
		await page.goto(`/?l8=dialog-one-scroll&look=${look}`, { waitUntil: 'domcontentloaded', timeout: 90_000 })
		const tabs = page.getByTestId('one-scroll-tabs')
		await expect(tabs).toBeVisible({ timeout: 60_000 })
		await expect(page.locator('.cn-icon-browser-panel__cell').first()).toBeVisible()

		const list = await scrollers(page)
		expect(list).toHaveLength(1)
		expect(list[0]).toContain('dialog__content')

		const title = page.getByTestId('cn-dialog-title')
		const save = page.getByRole('button', { name: 'Save' })
		const before = { title: await title.boundingBox(), tabs: await tabs.boundingBox(), save: await save.boundingBox() }
		await page.locator('.dialog__content').evaluate((el) => {
			el.scrollTop = el.scrollHeight
		})
		await page.waitForTimeout(100)
		const after = { title: await title.boundingBox(), tabs: await tabs.boundingBox(), save: await save.boundingBox() }

		expect(Math.abs(after.title.y - before.title.y)).toBeLessThan(1)
		expect(Math.abs(after.tabs.y - before.tabs.y)).toBeLessThan(1)
		expect(Math.abs(after.save.y - before.save.y)).toBeLessThan(1)

		const grid = await page.locator('.cn-icon-browser-panel__grid').first().evaluate((el) => ({
			scrollWidth: el.scrollWidth,
			clientWidth: el.clientWidth,
		}))
		expect(grid.scrollWidth).toBeLessThanOrEqual(grid.clientWidth)
	})
}
