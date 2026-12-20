// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// CnMapWidget on an image layer (map-image-layer task 3), in a real Leaflet:
// a click answers in the picture's pixels, and a pin placed by x/y stays on
// its pixel when the map zooms. The jest specs assert both against a mocked
// Leaflet; only a browser shows the real CRS, overlay and projection agree.

import { expect, test } from '@playwright/test'

const PAGE = '/?mapimage=1'
const WIDTH = 400
const HEIGHT = 200

/**
 * The picture's box on screen.
 *
 * @param {import('@playwright/test').Page} page The page.
 * @return {Promise<{x: number, y: number, width: number, height: number}>} The box.
 */
async function pictureBox(page) {
	const box = await page.locator('img.leaflet-image-layer').boundingBox()
	expect(box).not.toBeNull()
	return box
}

/**
 * The centre of the one circle marker on screen.
 *
 * @param {import('@playwright/test').Page} page The page.
 * @return {Promise<{x: number, y: number}>} The centre.
 */
async function pinCentre(page) {
	const box = await page.locator('.leaflet-overlay-pane path.leaflet-interactive').first().boundingBox()
	expect(box).not.toBeNull()
	return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

/**
 * Where a pixel of the picture is on screen.
 *
 * @param {{x: number, y: number, width: number, height: number}} box The picture's box.
 * @param {number} px Pixel x.
 * @param {number} py Pixel y.
 * @return {{x: number, y: number}} The screen point.
 */
function onScreen(box, px, py) {
	return { x: box.x + (px / WIDTH) * box.width, y: box.y + (py / HEIGHT) * box.height }
}

test.describe('map on an image layer', () => {
	test.beforeEach(async ({ page }) => {
		await page.route('**/api/places', (route) => route.fulfill({
			contentType: 'application/json',
			body: JSON.stringify([{ name: 'Mill', x: 300, y: 50 }]),
		}))
		await page.route('**/img/valley.svg', (route) => route.fulfill({
			contentType: 'image/svg+xml',
			body: '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="200"><rect width="400" height="200" fill="#cfe8cf"/><rect width="200" height="100" fill="#9cc29c"/></svg>',
		}))
		await page.goto(PAGE)
		await expect(page.locator('img.leaflet-image-layer')).toBeVisible()
		await expect(page.locator('.leaflet-overlay-pane path.leaflet-interactive')).toHaveCount(1)
	})

	test('a click answers in the picture\'s pixels', async ({ page }) => {
		const box = await pictureBox(page)
		// Keep the aspect: the picture is fitted, not stretched.
		expect(Math.abs(box.width / box.height - WIDTH / HEIGHT)).toBeLessThan(0.02)

		const target = onScreen(box, 100, 150)
		await page.mouse.click(target.x, target.y)
		await expect(page.getByTestId('map-image-click')).not.toHaveText('')
		const event = JSON.parse(await page.getByTestId('map-image-click').textContent())
		expect(Object.keys(event).sort()).toEqual(['x', 'y'])
		// One screen pixel is WIDTH / box.width picture pixels; allow two of them.
		const tolerance = 2 * (WIDTH / box.width)
		expect(Math.abs(event.x - 100)).toBeLessThanOrEqual(tolerance)
		expect(Math.abs(event.y - 150)).toBeLessThanOrEqual(tolerance)
	})

	test('a pin stays on its pixel when the map zooms', async ({ page }) => {
		let box = await pictureBox(page)
		let pin = await pinCentre(page)
		let expected = onScreen(box, 300, 50)
		expect(Math.abs(pin.x - expected.x)).toBeLessThanOrEqual(2)
		expect(Math.abs(pin.y - expected.y)).toBeLessThanOrEqual(2)

		const before = box.width
		await page.locator('.leaflet-control-zoom-in').click()
		await expect.poll(async () => (await pictureBox(page)).width).toBeGreaterThan(before * 1.5)
		// Let the zoom animation settle before measuring.
		await page.waitForTimeout(400)

		box = await pictureBox(page)
		pin = await pinCentre(page)
		expected = onScreen(box, 300, 50)
		expect(Math.abs(pin.x - expected.x)).toBeLessThanOrEqual(2)
		expect(Math.abs(pin.y - expected.y)).toBeLessThanOrEqual(2)
	})
})
