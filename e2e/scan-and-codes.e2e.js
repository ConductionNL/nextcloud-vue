// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// Scan a code on an index page in a real browser: Scan opens the camera
// (Chromium's fake device), the frames go to the browser's BarcodeDetector,
// the code lands in the address, the one match opens and its detail draws
// the record's code widget. Typing the code takes the same path.
//
// Reading the code is the browser's own BarcodeDetector (scan-field: no
// decoder library). Chromium on Linux ships none, so this run installs one
// that answers only for a playing camera frame (a <video> with a size) and
// counts the frames it was given; the camera, the stream, the address, the
// open and the camera release are the real ones.
//
// @spec openspec/specs/index-scan/spec.md#requirement-an-index-page-finds-a-record-by-scanning-its-code

import { expect, test } from '@playwright/test'

test.use({
	permissions: ['camera'],
	launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] },
})

/**
 * Installs a BarcodeDetector that reads `value` off any playing video frame.
 *
 * @param {import('@playwright/test').Page} page The page.
 * @param {string} value The code the camera "shows".
 */
async function detectorShowing(page, value) {
	await page.addInitScript((code) => {
		window.__scan = { frames: 0, formats: null }
		window.BarcodeDetector = class {
			constructor(options) {
				window.__scan.formats = (options && options.formats) || null
			}

			static async getSupportedFormats() {
				return ['qr_code', 'code_128', 'ean_13']
			}

			async detect(source) {
				const live = source instanceof HTMLVideoElement && source.videoWidth > 0 && !source.paused
				if (!live) {
					return []
				}
				window.__scan.frames++
				return [{ rawValue: code, format: 'qr_code' }]
			}
		}
	}, value)
}

test('a scanned code opens its record and the detail draws its code', async ({ page }) => {
	await detectorShowing(page, 'SN-0042')
	await page.goto('/?indexscan=1')
	await expect(page.getByText('Laptop Jansen').first()).toBeVisible()

	await page.getByTestId('cn-scan-field-start').click()
	await expect(page.getByTestId('scan-opened')).toHaveText('Scanner balie')

	// A real stream reached the detector, with the formats the page asked for.
	const scan = await page.evaluate(() => window.__scan)
	expect(scan.frames).toBeGreaterThan(0)
	expect(scan.formats).toEqual(['qr_code', 'code_128'])

	// The code is in the address and the list is filtered on it.
	await expect.poll(() => new URL(page.url()).hash).toContain('serial=SN-0042')
	await expect(page.getByText('Laptop Jansen')).toHaveCount(0)

	// The camera was let go after the read.
	await expect(page.getByTestId('cn-scan-field-video')).toBeHidden()
	await expect(page.getByTestId('cn-scan-field-start')).toBeVisible()

	// The opened record's code widget draws its serial as a Code 128 barcode.
	const detail = page.getByTestId('scan-detail')
	await expect(detail.getByTestId('cn-code-widget-bars')).toBeVisible()
	await expect(detail.getByText('SN-0042')).toBeVisible()
	await expect(detail.getByTestId('cn-code-widget-download')).toBeVisible()
})

test('a typed code takes the same path', async ({ page }) => {
	await detectorShowing(page, 'unused')
	await page.goto('/?indexscan=1')
	await page.getByTestId('cn-scan-field-input').locator('input').fill('SN-0043')
	await page.getByTestId('cn-index-page-scan-find').click()
	await expect(page.getByTestId('scan-opened')).toHaveText('Printer kantoor')
	const scan = await page.evaluate(() => window.__scan)
	expect(scan.frames).toBe(0)
})
