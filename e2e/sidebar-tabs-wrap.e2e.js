// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// dossiq#5376: the case sidebar's tabs do not fit on one row. They wrap onto
// a second row instead of a strip that scrolls sideways, so no label is cut
// off behind the edge and the hover highlight stays on the hovered tab (it is
// placed from viewport offsets, which a scrolled strip shifts).
// SidebarTabsHarness.vue (?sidebartabs=1).

import { expect, test } from '@playwright/test'

test.describe.configure({ mode: 'serial', timeout: 180_000 })

test.describe('object sidebar: a tab strip that does not fit', () => {
	test('wraps, every tab inside the strip, and the highlight lands on the hovered tab', async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 900 })
		await page.goto('/?sidebartabs=1', { waitUntil: 'domcontentloaded', timeout: 120_000 })
		const nav = page.locator('.app-sidebar-tabs__nav')
		await expect(nav).toBeVisible({ timeout: 120_000 })
		await page.waitForTimeout(300)

		const m = await nav.evaluate((el) => {
			const navRect = el.getBoundingClientRect()
			const tabs = [...el.querySelectorAll('.app-sidebar-tabs__tab')].map((t) => t.getBoundingClientRect())
			return {
				scrolls: el.scrollWidth > el.clientWidth + 1,
				outside: tabs.filter((r) => r.right > navRect.right + 1 || r.left < navRect.left - 1).length,
				rows: new Set(tabs.map((r) => Math.round(r.top))).size,
				count: tabs.length,
			}
		})
		expect(m.count).toBe(7)
		expect(m.scrolls).toBe(false)
		expect(m.outside).toBe(0)
		expect(m.rows).toBeGreaterThan(1)

		// Hover the last tab: the highlight covers it.
		const last = nav.locator('.app-sidebar-tabs__tab').last()
		await last.hover()
		await page.waitForTimeout(400)
		const d = await page.evaluate(() => {
			const hl = document.querySelector('.app-sidebar-tabs__highlight').getBoundingClientRect()
			const tabs = document.querySelectorAll('.app-sidebar-tabs__tab')
			const t = tabs[tabs.length - 1].getBoundingClientRect()
			return { dx: Math.abs(hl.left - t.left), dy: Math.abs(hl.top - t.top) }
		})
		expect(d.dx).toBeLessThanOrEqual(2)
		expect(d.dy).toBeLessThanOrEqual(2)
	})
})
