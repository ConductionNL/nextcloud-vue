// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// The AI companion on a page it does not own (chat-window-from-hex task 5):
// a full-viewport "editor" with no #app-content and no NcContent, as an office
// editor renders. The window opens in the hex's corner, the hex stays and
// toggles it, the two never overlap, and Escape closes the window.

import { expect, test } from '@playwright/test'

const AGENTS = [{ uuid: 'agent-1', name: 'Zaakassistent' }]

/**
 * Answer the companion's backend calls (hermiq is not in the harness).
 *
 * @param {import('@playwright/test').Page} page The page.
 */
async function answerChatBackend(page) {
	// Nextcloud tells the page which apps the user has; the companion probes only an installed one.
	await page.addInitScript(() => {
		window.OC = window.OC || {}
		window.OC.appswebroots = { ...(window.OC.appswebroots || {}), hermiq: '/apps/hermiq' }
	})
	await page.route('**/apps/hermiq/api/chat/health**', (route) => route.fulfill({ contentType: 'application/json', body: '{"status":"ok"}' }))
	await page.route('**/apps/hermiq/api/**', (route) => {
		const url = route.request().url()
		if (url.includes('/agents')) {
			return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ results: AGENTS }) })
		}
		return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ results: [] }) })
	})
}

/**
 * Whether two boxes share any area.
 *
 * @param {{x: number, y: number, width: number, height: number}} a First box.
 * @param {{x: number, y: number, width: number, height: number}} b Second box.
 * @return {boolean} True when they overlap.
 */
function overlaps(a, b) {
	return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
}

for (const corner of ['bottom-right', 'bottom-left']) {
	test(`${corner}: the window opens in the hex's corner, beside the hex, and the hex closes it`, async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 800 })
		await answerChatBackend(page)
		await page.goto(`/?aiwindow=1&corner=${corner}`)

		const hex = page.getByTestId('cn-ai-fab')
		await expect(hex).toBeVisible()
		expect(await page.evaluate(() => document.getElementById('app-content'))).toBeNull()

		await hex.click()
		const panel = page.getByTestId('cn-ai-panel')
		await expect(panel).toBeVisible()
		await expect(hex).toBeVisible()

		const win = await panel.boundingBox()
		const fab = await hex.boundingBox()
		expect(overlaps(win, fab)).toBe(false)
		// Same corner: the window sits above the hex and on the hex's side of the page.
		expect(win.y + win.height).toBeLessThanOrEqual(fab.y + 1)
		if (corner === 'bottom-right') {
			expect(win.x).toBeGreaterThan(1280 / 2)
			expect(fab.x).toBeGreaterThan(1280 / 2)
		} else {
			expect(win.x + win.width).toBeLessThan(1280 / 2)
			expect(fab.x + fab.width).toBeLessThan(1280 / 2)
		}
		// The hex keeps the √3:2 ratio.
		expect(Math.abs(fab.width / fab.height - Math.sqrt(3) / 2)).toBeLessThan(0.02)

		// The window carries its own close control and an agent title.
		await expect(page.getByTestId('cn-ai-panel-close')).toBeVisible()
		await expect(panel).toHaveAttribute('aria-label', /\S/)

		// The hex is clickable while the window is open, and closes it.
		await hex.click()
		await expect(panel).toBeHidden()
		await expect(hex).toBeVisible()
	})
}

test('Escape closes the window and the hex opens it again', async ({ page }) => {
	await answerChatBackend(page)
	await page.goto('/?aiwindow=1')
	const hex = page.getByTestId('cn-ai-fab')
	await hex.click()
	const panel = page.getByTestId('cn-ai-panel')
	await expect(panel).toBeVisible()
	await panel.press('Escape')
	await expect(panel).toBeHidden()
	await hex.click()
	await expect(panel).toBeVisible()
})
