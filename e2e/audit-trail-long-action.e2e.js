// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// A history row whose action has no label (a raw event name such as
// registry.subscription.requested) keeps its action beside the date instead
// of running over it, in a sidebar-wide tab. With a change counter under it
// the action moves up onto the date line, which is where it overlapped.

import { expect, test } from '@playwright/test'

const PAGE = '/?auditrestore=1'
const ENTRIES = [
	{ id: 1, action: 'registry.subscription.requested', created: '2026-12-05T20:09:00+00:00', userName: 'Ines de Vries', changed: { status: { old: 'new', new: 'requested' } } },
	{ id: 2, action: 'update', created: '2026-12-03T10:00:00+00:00', userName: 'Pieter Jansen', changed: { title: { old: 'a', new: 'b' } } },
]

/**
 * @param {object} a A DOMRect.
 * @param {object} b A DOMRect.
 * @return {boolean} Whether the two rectangles share any area.
 */
function overlaps(a, b) {
	return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
}

for (const width of [420, 360, 320]) {
	test(`a long action name does not overlap the date of its row at ${width}px`, async ({ page }) => {
		await page.route('**/objects/adressen/adres/adr-1/audit-trails**', (route) => route.fulfill({
			contentType: 'application/json',
			body: JSON.stringify({ results: ENTRIES, total: ENTRIES.length }),
		}))
		await page.goto(PAGE)
		await page.locator('.audit-restore-harness').evaluate((el, w) => {
			el.style.width = `${w}px`
		}, width)
		const row = page.locator('.cn-audit-entry').first()
		const name = row.locator('.list-item-content__name').first()
		const details = row.locator('.list-item-details__details').first()
		await expect(details).toHaveText('registry.subscription.requested')

		const [n, d] = await Promise.all([name.boundingBox(), details.boundingBox()])
		expect(overlaps(n, d)).toBe(false)
		// The whole action stays readable: nothing is clipped.
		const clipped = await details.evaluate((el) => el.scrollWidth > el.clientWidth + 1)
		expect(clipped).toBe(false)
		// And the row stays inside the tab.
		const tab = await page.locator('.cn-sidebar-tab').first().boundingBox()
		expect(d.x + d.width).toBeLessThanOrEqual(tab.x + tab.width + 1)
	})
}
