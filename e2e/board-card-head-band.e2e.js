// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// Board view (board look): a card with a one-line title draws no empty band
// under it (dossiq#5830). The 34px menu button and the selection checkbox sit
// in the card head beside the title; neither may make the head taller than
// the title line.
//
// WHY PLAYWRIGHT: heights are layout, which jsdom does not compute.

import { expect, test } from '@playwright/test'

test.describe.configure({ mode: 'serial', timeout: 120_000 })

for (const select of ['0', '1']) {
	test(`the card head is as tall as a one-line title (selectable=${select})`, async ({ page }) => {
		await page.goto(`/?screens=board&n=4&w=1184&select=${select}`, { waitUntil: 'domcontentloaded', timeout: 90_000 })
		const head = page.locator('.cn-board-view__card-head').first()
		await head.waitFor({ state: 'visible', timeout: 90_000 })
		await head.hover()
		const m = await head.evaluate((el) => ({
			head: el.getBoundingClientRect().height,
			title: el.querySelector('.cn-board-view__card-title').getBoundingClientRect().height,
		}))
		expect(m.head - m.title).toBeLessThanOrEqual(1)
	})
}
