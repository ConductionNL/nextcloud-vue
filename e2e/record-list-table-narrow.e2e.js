// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// A record-list table in a narrow side card keeps its number columns inside
// the card when the first column holds one long word (dossiq#5309, Team queue
// "Work in stock per case type").
//
// WHY PLAYWRIGHT: table column widths are layout, which jsdom does not compute.

import { expect, test } from '@playwright/test'

test.describe.configure({ mode: 'serial', timeout: 120_000 })

test('the number columns stay inside a narrow card', async ({ page }) => {
	await page.route('**/apps/openregister/api/objects/dossiq/caseType**', (route) => route.fulfill({
		status: 200,
		contentType: 'application/json',
		body: JSON.stringify({
			results: [
				{ id: 'a', title: 'Omgevingsvergunningaanvraagbehandelingsprocedure', open: 128, late: 12 },
				{ id: 'b', title: 'Melding openbare ruimte', open: 7, late: 0 },
			],
			total: 2,
		}),
	}))
	await page.setViewportSize({ width: 1024, height: 700 })
	await page.goto('/?l6=record-list-table-narrow', { waitUntil: 'domcontentloaded', timeout: 90_000 })
	const table = page.locator('[data-testid="cn-record-list-table"]')
	await table.waitFor({ state: 'visible', timeout: 60_000 })
	const m = await page.evaluate(() => {
		const card = document.querySelector('[data-testid="l6-record-list-table-narrow"]').getBoundingClientRect()
		const cells = [...document.querySelectorAll('[data-testid="cn-record-list-table"] tr > *:last-child')].map((el) => el.getBoundingClientRect().right)
		const numbers = [...document.querySelectorAll('[data-testid="cn-record-list-table"] td.cn-record-list__cell--end .cn-record-list__cell-text')].map((el) => el.getBoundingClientRect().height)
		return { cardRight: card.right, rights: cells, numberHeights: numbers }
	})
	for (const right of m.rights) {
		expect(right).toBeLessThanOrEqual(m.cardRight)
	}
	// A count never breaks over two lines.
	const one = Math.min(...m.numberHeights)
	m.numberHeights.forEach((h) => expect(h).toBeLessThan(one * 1.5))
})
