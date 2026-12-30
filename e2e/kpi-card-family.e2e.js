// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// The four "one number" widgets read as one family on a board-look dashboard
// (nextcloud-vue#3225): Comparison / delta, Gauge / utilization, Statistic /
// KPI and Statistic card each put their label and their number at the same
// place, in the same size, weight and colour, in a 461 x 272px card-fit cell
// as Launchpad draws them at 4x4. Positions only exist in a real browser.
//
// @spec openspec/specs/kpi-card-family/spec.md#requirement-the-one-number-widgets-share-the-board-tile

import { expect, test } from '@playwright/test'

/**
 * Open the harness and measure each cell's label and number.
 *
 * @param {import('@playwright/test').Page} page The page.
 * @param {string} query Extra query string.
 * @return {Promise<Array<object>>} One entry per cell.
 */
async function measure(page, query = '') {
	// The statistic card counts through OpenRegister's aggregation endpoint.
	await page.route('**/apps/openregister/**', (route) => route.fulfill({ json: { value: 15, total: 15 } }))
	await page.goto('/?kpifamily=1' + query, { waitUntil: 'domcontentloaded', timeout: 90_000 })
	await expect(page.locator('[data-testid="kpi-family-cell"]')).toHaveCount(4)
	await expect(page.locator('[data-testid="kpi-family-cell"] .cn-kpi-card__value, [data-testid="kpi-family-cell"] .cn-gauge-widget__pct')).toHaveCount(4)
	return page.locator('[data-testid="kpi-family-cell"]').evaluateAll((cells) => cells.map((cell) => {
		const box = cell.getBoundingClientRect()
		const at = (el) => {
			const r = el.getBoundingClientRect()
			const cs = getComputedStyle(el)
			return { x: Math.round(r.left - box.left), y: Math.round(r.top - box.top), size: cs.fontSize, weight: cs.fontWeight, color: cs.color }
		}
		return {
			kind: cell.dataset.kind,
			label: at(cell.querySelector('.cn-kpi-card__title, .cn-gauge-widget__label')),
			value: at(cell.querySelector('.cn-kpi-card__value, .cn-gauge-widget__pct')),
		}
	}))
}

test.describe('the one-number widgets', () => {
	test('place label and number alike in the board look', async ({ page }) => {
		const cells = await measure(page)
		const [first, ...rest] = cells
		for (const cell of rest) {
			expect({ kind: cell.kind, ...cell.label }).toEqual({ kind: cell.kind, ...first.label })
			expect({ kind: cell.kind, ...cell.value }).toEqual({ kind: cell.kind, ...first.value })
		}
		// Set from the top of the card, the label above the number.
		expect(first.label.y).toBeLessThan(40)
		expect(first.value.y).toBeGreaterThan(first.label.y)
		expect(first.label.weight).toBe('400')
		expect(first.value.weight).toBe('700')
	})

	test('control: the Nextcloud look keeps the gauge head row', async ({ page }) => {
		await measure(page, '&plain=1')
		await expect(page.locator('[data-kind="gauge"] .cn-gauge-widget__head')).toBeVisible()
		await expect(page.locator('[data-kind="delta"] .cn-kpi-card--board')).toHaveCount(0)
	})
})
