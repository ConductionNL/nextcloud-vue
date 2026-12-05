// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// Board-look folder tabs keep one row (Ruben's KVK review, 3 Dec, item 4): the
// nine organisation tabs wrapped onto two rows. Now the tabs that do not fit
// go under "More…" on the last tab, and a tab picked there is drawn last,
// joined to the menu. Widths are measured, so a real browser.
//
// @spec openspec/changes/board-tabs-fit-the-width/specs/board-tabs-fit-the-width/spec.md#requirement-board-tabs-that-do-not-fit-go-under-more-on-the-last-tab

import { expect, test } from '@playwright/test'
import fs from 'fs'

const BOARD_CSS = ['src/css/look-board.css', 'src/css/look-board-detail.css']
	.map((file) => fs.readFileSync(file, 'utf8'))
	.join('\n')

test.describe.configure({ mode: 'serial', timeout: 120_000 })

/**
 * Open the fit harness at a width, with the board stylesheets in place.
 *
 * @param {import('@playwright/test').Page} page The page.
 * @param {number} width The box width in px.
 * @return {Promise<void>} Resolves once the strip is laid out.
 */
async function openHarness(page, width) {
	await page.goto(`/?tabsfit=board&w=${width}`, { waitUntil: 'domcontentloaded', timeout: 90_000 })
	await page.locator('.tabs-fit [role="tab"]').first().waitFor({ state: 'visible', timeout: 60_000 })
	await page.evaluate((text) => {
		const style = document.createElement('style')
		style.textContent = text
		document.head.prepend(style)
	}, BOARD_CSS)
	// The stylesheet changes the widths: resize once so the strip measures again.
	await page.evaluate(() => {
		const box = document.querySelector('.tabs-fit')
		box.style.width = (parseFloat(box.style.width) + 1) + 'px'
	})
	await page.waitForTimeout(150)
}

/**
 * The tops of the strip's tabs and of the "More…" tab, and their right edges.
 *
 * @param {import('@playwright/test').Page} page The page.
 * @return {Promise<object>} Geometry of the strip.
 */
function geometry(page) {
	return page.evaluate(() => {
		const strip = document.querySelector('.tabs-fit .cn-tabs__strip').getBoundingClientRect()
		const tabs = [...document.querySelectorAll('.tabs-fit [role="tab"]')].map((el) => {
			const r = el.getBoundingClientRect()
			return { text: el.textContent.trim().replace(/\s+/g, ' '), top: Math.round(r.top), right: r.right }
		})
		const moreEl = document.querySelector('.tabs-fit .cn-tabs__fit-more')
		const more = moreEl ? moreEl.getBoundingClientRect() : null
		return { stripRight: strip.right, tabs, more: more && { top: Math.round(more.top), left: more.left, right: more.right } }
	})
}

test('nine tabs at 1400px: all on one row, no menu', async ({ page }) => {
	await openHarness(page, 1400)
	const g = await geometry(page)
	expect(g.tabs).toHaveLength(9)
	expect(new Set(g.tabs.map((t) => t.top)).size).toBe(1)
	expect(g.more).toBeNull()
})

test('nine tabs at 820px: one row, the rest under a last More tab', async ({ page }) => {
	await openHarness(page, 820)
	const g = await geometry(page)
	expect(g.tabs.length).toBeGreaterThan(3)
	expect(g.tabs.length).toBeLessThan(9)
	expect(new Set(g.tabs.map((t) => t.top)).size).toBe(1)
	expect(g.tabs[g.tabs.length - 1].text).toBe('More')
	expect(g.tabs[g.tabs.length - 1].right).toBeLessThanOrEqual(g.stripRight + 0.5)
	await page.screenshot({ path: test.info().outputPath('fit-820.png'), clip: { x: 0, y: 0, width: 880, height: 140 } })
})

test('the menu lists the hidden sections, left-aligned under More', async ({ page }) => {
	await openHarness(page, 820)
	await page.getByRole('tab', { name: 'More' }).click()
	const menu = page.getByRole('menu')
	await expect(menu).toBeVisible()
	const items = await page.getByRole('menuitem').allTextContents()
	expect(items.map((t) => t.replace(/\s+/g, ' ').trim()).at(-1)).toBe('Historie')
	const [tab, box] = await Promise.all([page.getByRole('tab', { name: 'More' }).boundingBox(), menu.boundingBox()])
	expect(Math.abs(box.x - tab.x)).toBeLessThan(1)
	await expect(page.getByRole('menuitem').first()).toBeFocused()
	await page.screenshot({ path: test.info().outputPath('fit-820-menu.png'), clip: { x: 0, y: 0, width: 880, height: 300 } })
	await page.keyboard.press('Escape')
	await expect(menu).toHaveCount(0)
	await expect(page.getByRole('tab', { name: 'More' })).toBeFocused()
})

test('picking Contactpersonen: the last tab takes its name, the others stay put', async ({ page }) => {
	await openHarness(page, 820)
	const before = await geometry(page)
	await page.getByRole('tab', { name: 'More' }).click()
	await page.getByRole('menuitem', { name: /Contactpersonen/ }).click()
	await expect(page.locator('.tabs-fit .tabs-fit__panel:visible')).toHaveText('Contactpersonen panel')
	const g = await geometry(page)
	expect(g.tabs[g.tabs.length - 1].text).toBe('Contactpersonen 3')
	expect(g.tabs.slice(0, -1).map((t) => [t.text, t.top])).toEqual(before.tabs.slice(0, -1).map((t) => [t.text, t.top]))
	expect(g.tabs[g.tabs.length - 1].right).toBeLessThanOrEqual(g.stripRight + 0.5)
	await expect(page.locator('.tabs-fit [role="tab"][aria-selected="true"]')).toHaveText(/Contactpersonen/)
	await page.screenshot({ path: test.info().outputPath('fit-820-picked.png'), clip: { x: 0, y: 0, width: 880, height: 140 } })
	// Opened, the last tab still ends inside the strip.
	await page.getByRole('tab', { name: 'Overzicht' }).click()
	await expect(page.locator('.tabs-fit [role="tab"]').last()).toHaveText(/Contactpersonen/)
	await expect(page.locator('.tabs-fit [role="tab"]').last()).toHaveAttribute('aria-selected', 'false')
	await page.screenshot({ path: test.info().outputPath('fit-820-kept.png'), clip: { x: 0, y: 0, width: 880, height: 140 } })
})

test('every hidden section, opened as the last tab, still ends inside the strip', async ({ page }) => {
	for (const width of [700, 820, 1000]) {
		await openHarness(page, width)
		await page.locator('.tabs-fit [data-testid="cn-tabs-fit-more"]').click()
		const names = (await page.locator('.cn-tabs__fit-menu-label').allTextContents()).map((t) => t.trim())
		await page.keyboard.press('Escape')
		for (const name of names) {
			await page.locator('.tabs-fit [data-testid="cn-tabs-fit-more-chevron"]').click()
			await page.locator('.cn-tabs__fit-menu-label', { hasText: name }).click()
			const g = await geometry(page)
			expect(g.tabs[g.tabs.length - 1].text.startsWith(name)).toBe(true)
			expect(g.tabs[g.tabs.length - 1].right).toBeLessThanOrEqual(g.stripRight + 0.5)
			expect(new Set(g.tabs.map((t) => t.top)).size).toBeLessThanOrEqual(2)
		}
	}
})

test('the folder tabs\' top corners follow the theme\'s --cn-tab-radius', async ({ page }) => {
	await openHarness(page, 1400)
	const radius = () => page.evaluate(() => {
		const cs = getComputedStyle(document.querySelector('.tabs-fit [role="tab"]'))
		return [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomLeftRadius]
	})
	expect(await radius()).toEqual(['8px', '8px', '0px'])
	await page.evaluate(() => document.querySelector('.tabs-fit').style.setProperty('--cn-tab-radius', '0px'))
	expect(await radius()).toEqual(['0px', '0px', '0px'])
})
