// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// @spec openspec/changes/layout-phone-width/specs/phone-width-layout/spec.md#requirement-a-narrow-table-shows-its-rows-as-cards
//
// A table narrower than 600px of its own box draws its rows as cards and does
// not scroll sideways; the naming cell is the heading, the other cells are
// label and value lines. It follows the box, not the screen: a 480px pane on a
// wide screen shows cards, an 800px box keeps the table. jsdom computes no
// layout, so only a browser can measure it (classes in CnDataTableNarrow.spec.js).

import { expect, test } from '@playwright/test'

test.describe.configure({ timeout: 120_000 })

/**
 * Open the harness and wait for the four tables.
 *
 * @param {import('@playwright/test').Page} page The page.
 * @return {Promise<void>}
 */
async function open(page) {
	await page.setViewportSize({ width: 1440, height: 900 })
	await page.goto('/?dtcards=1', { waitUntil: 'domcontentloaded', timeout: 90_000 })
	await page.locator('[data-testid="dt-cards-off"] tbody tr').first().waitFor({ state: 'visible', timeout: 60_000 })
}

/**
 * Measure one harness box.
 *
 * @param {import('@playwright/test').Page} page The page.
 * @param {string} id The box's data-testid.
 * @return {Promise<object>} narrow class, sideways overflow, first row's cells.
 */
function measure(page, id) {
	return page.locator(`[data-testid="${id}"]`).evaluate((box) => {
		const port = box.querySelector('.cn-data-table__scroll')
		const row = box.querySelector('tbody tr.cn-table-row')
		const cells = [...row.querySelectorAll('td')].map((td) => {
			const b = td.getBoundingClientRect()
			return { x: Math.round(b.x), w: Math.round(b.width), cls: td.className, label: td.dataset.label || null }
		})
		return {
			narrow: box.querySelector('table').classList.contains('cn-data-table--narrow'),
			overflow: port.scrollWidth - port.clientWidth,
			boxWidth: Math.round(box.getBoundingClientRect().width),
			cells,
		}
	})
}

test('a 360px box shows cards without sideways scroll, heading first', async ({ page }) => {
	await open(page)
	await expect.poll(async () => (await measure(page, 'dt-cards-360')).narrow).toBe(true)
	const m = await measure(page, 'dt-cards-360')
	expect(m.overflow).toBeLessThanOrEqual(1)
	// Every cell is a full-width line of the card, stacked, inside the box.
	const lefts = new Set(m.cells.map((c) => c.x))
	expect(lefts.size).toBe(1)
	for (const c of m.cells) {
		expect(c.w).toBeLessThanOrEqual(m.boxWidth)
	}
	const title = m.cells.find((c) => c.cls.includes('cn-table-col--title'))
	expect(title).toBeTruthy()
	expect(m.cells.some((c) => c.cls.includes('cn-table-col--checkbox'))).toBe(true)
	expect(m.cells.some((c) => c.cls.includes('cn-table-col--actions'))).toBe(true)
	// The header row is hidden from sight (still read by a screen reader).
	const head = await page.locator('[data-testid="dt-cards-360"] thead').boundingBox()
	expect(head.height).toBeLessThanOrEqual(1)
})

test('a 480px pane on a 1440px screen shows cards; an 800px box keeps the table', async ({ page }) => {
	await open(page)
	await expect.poll(async () => (await measure(page, 'dt-cards-480')).narrow).toBe(true)
	expect((await measure(page, 'dt-cards-480')).overflow).toBeLessThanOrEqual(1)
	expect((await measure(page, 'dt-cards-800')).narrow).toBe(false)
})

test('stackOnNarrow false keeps the table in a narrow box (control)', async ({ page }) => {
	await open(page)
	const m = await measure(page, 'dt-cards-off')
	expect(m.narrow).toBe(false)
	expect(m.overflow).toBeGreaterThan(100)
})
