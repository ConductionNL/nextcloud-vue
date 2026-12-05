// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// @spec openspec/changes/form-signature-audio-location-fields/specs/manifest-form-logic/spec.md
//   A signature is sent as a PNG image
//   An audio field records a clip no longer than its limit
//   A location field fills the latitude and longitude properties
//
// A form with granted geolocation and Chromium's fake microphone submits a
// drawn signature, a recorded clip and a position.

import { expect, test } from '@playwright/test'

test.use({
	permissions: ['geolocation', 'microphone'],
	geolocation: { latitude: 52.0116, longitude: 4.3571, accuracy: 12 },
	launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] },
})

test('a form submits a signature, a spoken note and a position', async ({ page }) => {
	await page.goto('/?devicefields=1')
	const canvas = page.locator('.cn-signature-capture__canvas')
	await expect(canvas).toBeVisible({ timeout: 10_000 })

	// Draw a stroke on the pad.
	const box = await canvas.boundingBox()
	await page.mouse.move(box.x + 20, box.y + 60)
	await page.mouse.down()
	await page.mouse.move(box.x + 120, box.y + 30, { steps: 8 })
	await page.mouse.move(box.x + 220, box.y + 80, { steps: 8 })
	await page.mouse.up()

	// The microphone is asked only on Record; stop after a second.
	await page.getByTestId('cn-audio-capture-record').click()
	await expect(page.getByTestId('cn-audio-capture-stop')).toBeVisible()
	await page.waitForTimeout(1200)
	await page.getByTestId('cn-audio-capture-stop').click()
	await expect(page.getByTestId('cn-audio-capture-player')).toBeVisible({ timeout: 5_000 })

	// The position is read only on Use my position.
	await page.getByTestId('cn-geo-capture-ask').click()
	await expect(page.getByTestId('cn-geo-capture-lat').locator('input')).toHaveValue('52.0116')

	await page.locator('button', { hasText: 'Submit' }).click()
	const result = page.getByTestId('devicefields-result')
	await expect(result).not.toHaveText('none', { timeout: 5_000 })
	const payload = JSON.parse(await result.textContent())

	expect(payload.handtekening).toMatch(/^data:image\/png;base64,/)
	expect(payload.toelichting).toMatch(/^data:audio\//)
	expect(payload.lat).toBeCloseTo(52.0116, 4)
	expect(payload.lng).toBeCloseTo(4.3571, 4)
	expect(payload.nauwkeurigheid).toBe(12)
	expect(payload).not.toHaveProperty('positie')
})
