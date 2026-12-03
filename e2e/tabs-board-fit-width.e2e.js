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

test('nine tabs at 820px: one row, the rest under "More…" on the last tab', async ({ page }) => {
	await openHarness(page, 820)
	const g = await geometry(page)
	expect(g.tabs.length).toBeGreaterThan(2)
	expect(g.tabs.length).toBeLessThan(9)
	expect(new Set(g.tabs.map((t) => t.top)).size).toBe(1)
	expect(g.more).not.toBeNull()
	expect(g.more.right).toBeLessThanOrEqual(g.stripRight + 0.5)
	expect(g.more.left).toBeGreaterThanOrEqual(g.tabs[g.tabs.length - 1].right)
	await expect(page.locator('.tabs-fit .cn-tabs__fit-more')).toContainText('More…')
	await page.screenshot({ path: test.info().outputPath('fit-820.png'), clip: { x: 0, y: 0, width: 880, height: 140 } })
})

test('picking Contactpersonen draws it last, joined to the menu, still one row', async ({ page }) => {
	await openHarness(page, 820)
	await page.locator('.tabs-fit [data-testid="cn-tabs-fit-more"] button').first().click()
	await page.getByRole('menuitem', { name: /Contactpersonen/ }).click()
	await expect(page.locator('.tabs-fit .tabs-fit__panel:visible')).toHaveText('Contactpersonen panel')
	const g = await geometry(page)
	expect(g.tabs[g.tabs.length - 1].text).toBe('Contactpersonen 3')
	expect(new Set([...g.tabs.map((t) => t.top), g.more.top]).size).toBeLessThanOrEqual(2)
	expect(g.more.right).toBeLessThanOrEqual(g.stripRight + 0.5)
	// Joined: the chevron starts where the picked tab ends.
	expect(Math.abs(g.more.left - g.tabs[g.tabs.length - 1].right)).toBeLessThan(1.5)
	await expect(page.locator('.tabs-fit [role="tab"][aria-selected="true"]')).toHaveText(/Contactpersonen/)
	await page.screenshot({ path: test.info().outputPath('fit-820-picked.png'), clip: { x: 0, y: 0, width: 880, height: 140 } })
})

test('"More…" is as tall as a closed tab and sits on the same line', async ({ page }) => {
	await openHarness(page, 820)
	const box = await page.evaluate(() => {
		const closed = document.querySelector('.tabs-fit [role="tab"][aria-selected="false"]').getBoundingClientRect()
		const more = document.querySelector('.tabs-fit .cn-tabs__fit-more').getBoundingClientRect()
		return { closedTop: closed.top, closedBottom: closed.bottom, moreTop: more.top, moreBottom: more.bottom }
	})
	expect(Math.abs(box.moreTop - box.closedTop)).toBeLessThan(1)
	expect(Math.abs(box.moreBottom - box.closedBottom)).toBeLessThan(1)
})
