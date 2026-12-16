// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// In the board look the open tab flows into ONE content block (the DqZaak
// board). A data widget in the panel renders chromeless, but the board's card
// rule gave its wrapper a border and a 12px radius again: a second card inside
// the panel, whose left edge ran down from the open tab and whose rounded top
// right drew a line across the top right of the content block.
//
// Geometry and the cascade, so a real browser. The board stylesheets are put
// FIRST in the head, the order the built library ships them in (they precede
// the component styles in dist/nextcloud-vue.css), so ties resolve as they do
// in an app.

import { expect, test } from '@playwright/test'
import fs from 'fs'

const BOARD_CSS = ['src/css/look-board.css', 'src/css/look-board-detail.css']
	.map((file) => fs.readFileSync(file, 'utf8'))
	.join('\n')

test.describe.configure({ mode: 'serial', timeout: 120_000 })

/**
 * Open the board-look tabs harness with the look's stylesheets in place.
 *
 * @param {import('@playwright/test').Page} page The page.
 * @return {Promise<void>} Resolves once the panel content is rendered.
 */
async function openHarness(page) {
	await page.goto('/?tabswidget=board', { waitUntil: 'domcontentloaded', timeout: 90_000 })
	await page.locator('.tabs-board .cn-tabs__content .cn-widget-wrapper').first().waitFor({ state: 'visible', timeout: 60_000 })
	await page.evaluate((text) => {
		const style = document.createElement('style')
		style.textContent = text
		document.head.prepend(style)
	}, BOARD_CSS)
}

test.describe('CnTabsWidget in the board look', () => {
	test('the harness renders the board strip with a widget in the panel (precondition)', async ({ page }) => {
		await openHarness(page)
		await expect(page.locator('.tabs-board .cn-tabs--board')).toHaveCount(1)
		await expect(page.locator('.tabs-board .cn-tabs__nav-item--active')).toHaveCount(1)
	})

	test('the panel holds no second card: nothing inside it draws a border', async ({ page }) => {
		await openHarness(page)
		const bordered = await page.evaluate(() => {
			const panel = document.querySelector('.tabs-board .cn-tabs__content')
			const panelWidth = panel.getBoundingClientRect().width
			return [...panel.querySelectorAll('*')]
				.filter((el) => el.getBoundingClientRect().width > panelWidth / 2)
				.filter((el) => {
					const cs = getComputedStyle(el)
					return ['Top', 'Right', 'Left'].some((side) => parseFloat(cs[`border${side}Width`]) > 0 && cs[`border${side}Style`] !== 'none')
				})
				.map((el) => el.className)
		})
		expect(bordered).toEqual([])
	})

	// design-system#147: the card carries its full border, the strip draws no
	// line, and the open tab overlaps the card's top border by 1px, painted
	// above it, so it flows into the card as a folder tab.
	test('the strip draws no line and the card carries its own top border', async ({ page }) => {
		await openHarness(page)
		const edges = await page.evaluate(() => {
			const bar = document.querySelector('.tabs-board .cn-tabs__bar')
			const after = getComputedStyle(bar, '::after')
			const panel = getComputedStyle(document.querySelector('.tabs-board .cn-tabs__content'))
			return {
				barBottom: parseFloat(getComputedStyle(bar).borderBottomWidth),
				afterDrawn: after.content !== 'none' && after.content !== 'normal' && parseFloat(after.borderBottomWidth) > 0,
				panelTop: parseFloat(panel.borderTopWidth),
				panelRadiusTopRight: parseFloat(panel.borderTopRightRadius),
			}
		})
		expect(edges.barBottom).toBe(0)
		expect(edges.afterDrawn).toBe(false)
		expect(edges.panelTop).toBe(1)
		expect(edges.panelRadiusTopRight).toBeGreaterThan(0)
	})

	test('the open tab overlaps the card top border by 1px and paints over it', async ({ page }) => {
		await openHarness(page)
		const join = await page.evaluate(() => {
			const tabEl = document.querySelector('.tabs-board .cn-tabs__nav-item--active')
			const tab = tabEl.getBoundingClientRect()
			const panel = document.querySelector('.tabs-board .cn-tabs__content').getBoundingClientRect()
			const hit = document.elementFromPoint(tab.left + tab.width / 2, panel.top + 0.5)
			return { overlap: Math.round(tab.bottom - panel.top), topIsTab: tabEl.contains(hit) }
		})
		expect(join.overlap).toBe(1)
		expect(join.topIsTab).toBe(true)
	})
})

test.describe('CnTabsWidget in the board look, narrow', () => {
	// Ruben: no inner scrollbars and, since his KVK review (3 Dec), no second
	// row either (board Tabs, "Tabs that do not fit go under More"): a strip
	// wider than its box keeps one row and hides the rest under a last tab.
	test('tabs that exceed the width keep one row: the strip neither scrolls nor wraps', async ({ page }) => {
		await openHarness(page)
		// The two tabs need about 190px side by side; at 300px the strip is
		// 198px wide and they fit, so the box is made narrower than that.
		await page.evaluate(() => {
			document.querySelector('.tabs-board').style.width = '220px'
		})
		await page.waitForTimeout(200)
		const strip = await page.evaluate(() => {
			const nav = document.querySelector('.tabs-board .cn-tabs__nav')
			const box = document.querySelector('.tabs-board .cn-tabs__strip').getBoundingClientRect()
			const tabs = [...nav.querySelectorAll('[role="tab"]')].map((el) => el.getBoundingClientRect())
			return {
				overflowX: getComputedStyle(nav).overflowX,
				scrollable: nav.scrollWidth > nav.clientWidth + 1,
				rows: new Set(tabs.map((r) => Math.round(r.top))).size,
				inside: tabs.every((r) => r.right <= box.right + 0.5),
				more: nav.querySelector('[data-testid="cn-tabs-fit-more"]') !== null,
			}
		})
		expect(strip, JSON.stringify(strip)).toMatchObject({ overflowX: 'visible', scrollable: false })
		expect(strip.rows).toBe(1)
		expect(strip.inside).toBe(true)
		expect(strip.more).toBe(true)
	})
})

test.describe('CnTabsWidget panel with a list footer', () => {
	// The list widget's footer Add bleeds 16px through its card's padding. In the
	// board look the panel of a tab is the card and pads 20px 22px, so the footer
	// bleeds 22px at the sides and 20px at the bottom; a bleed short of the
	// padding left a gap, one past it made the panel scroll (the lead page).
	test('a list footer in the panel bleeds the panel padding and does not make it scroll', async ({ page }) => {
		await openHarness(page)
		const result = await page.evaluate(() => {
			// The list widget's own footer rule (its component is not in this harness).
			const style = document.createElement('style')
			style.textContent = '.cn-object-list-widget__add { align-self: stretch; border-top: 1px solid #ccc; margin: auto -16px -16px; padding: 4px; }'
			document.head.prepend(style)
			const host = document.querySelector('.tabs-board .cn-tabs__content > .cn-tab:not([hidden]) > .cn-detail-widget-host--bare')
			const footer = document.createElement('div')
			footer.className = 'cn-object-list-widget__add'
			footer.textContent = 'Add'
			host.appendChild(footer)
			const content = document.querySelector('.tabs-board .cn-tabs__content')
			return {
				margin: getComputedStyle(footer).marginRight,
				bottom: getComputedStyle(footer).marginBottom,
				overX: content.scrollWidth - content.clientWidth,
				overY: content.scrollHeight - content.clientHeight,
			}
		})
		expect(result.margin).toBe('-22px')
		expect(result.bottom).toBe('-20px')
		expect(result.overX).toBeLessThanOrEqual(0)
		expect(result.overY).toBeLessThanOrEqual(0)
	})
})
