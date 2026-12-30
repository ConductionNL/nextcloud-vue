// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// CnBrandBar in a header, measured in a browser (screens-brand-block-top-bar
// task 4): the brand link is 237px wide with a 34px emblem, the block is the
// header's first child before Nextcloud's own app menu, the divider follows 12px
// on, and Nextcloud's own nodes are left where they were.

import { expect, test } from '@playwright/test'

for (const emblem of ['url', 'theme']) {
	test(`the brand block is 237px with a 34px emblem (${emblem} emblem)`, async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 900 })
		await page.goto(`/?brandbar=1${emblem === 'theme' ? '&emblem=theme' : ''}`)

		const brand = page.getByTestId('cn-brand-bar-brand')
		await expect(brand).toBeVisible()
		await expect(page.getByTestId('brand-bar-unavailable')).toHaveText('mounted')

		const box = await brand.boundingBox()
		expect(Math.round(box.width)).toBe(237)

		const emblemBox = await page.getByTestId('cn-brand-bar-emblem').boundingBox()
		expect(Math.round(emblemBox.height)).toBe(34)
		if (emblem === 'theme') {
			expect(Math.round(emblemBox.width)).toBe(34)
		}

		// The block is the header's first child; Nextcloud's nodes follow, untouched and in order.
		const order = await page.evaluate(() => Array.from(document.getElementById('header').children).map((el) => el.className.split(' ')[0]))
		expect(order).toEqual(['cn-brand-bar-host', 'header-start', 'header-end'])

		// The divider follows the brand link 12px on, inside the 50px header.
		const divider = await page.locator('.cn-brand-bar__divider').boundingBox()
		expect(Math.round(divider.x - (box.x + box.width))).toBe(12)
		const header = await page.locator('#header').boundingBox()
		expect(box.y).toBeGreaterThanOrEqual(header.y - 1)
		expect(box.y + box.height).toBeLessThanOrEqual(header.y + header.height + 1)
	})
}

test('a re-rendered header gets the same block back, not a second one', async ({ page }) => {
	await page.goto('/?brandbar=1')
	await expect(page.getByTestId('cn-brand-bar-brand')).toBeVisible()

	// Nextcloud re-renders the header: its children are replaced.
	await page.evaluate(() => {
		const header = document.getElementById('header')
		header.replaceChildren(...Array.from(header.children).filter((el) => !el.classList.contains('cn-brand-bar-host')))
	})
	await expect(page.locator('#header > .cn-brand-bar-host')).toHaveCount(1)
	await expect(page.getByTestId('cn-brand-bar-brand')).toHaveCount(1)
	await expect(page.getByTestId('cn-brand-bar-brand')).toBeVisible()
})

// dossiq#5287: the header showed the logo and the app name twice, and the
// divider stood 14px left of the navigation's edge. Board DqKop: the brand link
// 14px in, the divider 12px after it (on the 264px navigation's edge), then the
// apps button; Nextcloud's own logo and current-app name are not drawn beside it.
test('Nextcloud\'s own logo and current app give way to the block; the divider meets the navigation', async ({ page }) => {
	await page.setViewportSize({ width: 1440, height: 900 })
	await page.goto('/?brandbar=1')
	const brand = page.getByTestId('cn-brand-bar-brand')
	await expect(brand).toBeVisible()
	await expect(page.getByTestId('nc-logo')).toBeHidden()
	await expect(page.getByTestId('nc-current-app')).toBeHidden()
	await expect(page.getByTestId('nc-waffle')).toBeVisible()
	// Still in the DOM, untouched: only hidden by the stylesheet.
	await expect(page.locator('#header #nextcloud')).toHaveCount(1)
	const header = await page.locator('#header').boundingBox()
	const box = await brand.boundingBox()
	expect(Math.round(box.x - header.x)).toBe(14)
	const divider = await page.locator('.cn-brand-bar__divider').boundingBox()
	expect(Math.round(divider.x + divider.width - header.x)).toBe(264)
	const waffle = await page.getByTestId('nc-waffle').boundingBox()
	expect(Math.round(waffle.x - (divider.x + divider.width))).toBe(12)
})
