// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// The flow share panel's add row (who, what may they do, Add) stays inside
// the flow sidebar. At 1440 px the Add button was cut off at the sidebar's
// right edge: NcSelect keeps a 260 px minimum width, so one unwrapped row of
// select + permission + button was wider than the sidebar body.
//
// WHY PLAYWRIGHT: whether a flex row overflows its column is layout, which
// jsdom does not do.

import { expect, test } from '@playwright/test'

test.describe.configure({ mode: 'serial', timeout: 120_000 })

for (const look of ['nextcloud', 'board']) {
	test(`the ${look} look keeps the add row inside a sidebar-wide column`, async ({ page }) => {
		await page.route('**/api/flows/*/shares', (route) => route.fulfill({
			status: 200,
			contentType: 'application/json',
			body: JSON.stringify({ sharedWith: [{ type: 'group', id: 'vergunningen', permission: 'run' }] }),
		}))
		await page.setViewportSize({ width: 1440, height: 900 })
		await page.goto(`/?l8=share-panel-fits&look=${look}`, { waitUntil: 'domcontentloaded', timeout: 90_000 })
		const columns = page.getByTestId('share-panel-fits-column')
		await expect(columns.first().getByTestId('flow-share-add')).toBeVisible({ timeout: 60_000 })

		for (const column of await columns.all()) {
			const width = await column.getAttribute('data-width')
			const box = await column.boundingBox()
			const panel = await column.getByTestId('flow-share-panel').boundingBox()
			for (const id of ['flow-share-who', 'flow-share-add-permission', 'flow-share-add', 'flow-share-row-permission', 'flow-share-remove']) {
				const part = await column.getByTestId(id).first().boundingBox()
				expect(part.x, `${id} at ${width} px starts inside the column`).toBeGreaterThanOrEqual(box.x - 0.5)
				expect(part.x + part.width, `${id} at ${width} px ends inside the panel`).toBeLessThanOrEqual(panel.x + panel.width + 0.5)
			}
			const scrolls = await column.evaluate((el) => el.scrollWidth > el.clientWidth + 1)
			expect(scrolls, `nothing overflows the ${width} px column`).toBe(false)
		}
	})
}
