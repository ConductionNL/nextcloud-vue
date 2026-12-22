// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// Files without the Viewer (files-preview-in-place task 4): on a page where
// `OCA.Viewer` is not loaded, as the public runtime renders it, a PDF opens in
// the browser's own viewer in a new tab and a CSV opens in CnFilePreview in the
// page, both from the public download URL the file carries.

import { expect, test } from '@playwright/test'

const PAGE = '/?filepreview=1'
const PDF_URL = '/index.php/s/abc123/download/Besluit.pdf'
const CSV_URL = '/index.php/s/def456/download/Afvalinzameling%202025.csv'
const CSV = ['wijk,dag,soort', ...Array.from({ length: 150 }, (_, i) => `Wijk ${i + 1},maandag,gft`)].join('\n')

test.describe('file preview without the Viewer', () => {
	test.beforeEach(async ({ page }) => {
		await page.route('**/objects/publicaties/publicatie/pub-1/files**', (route) => route.fulfill({
			contentType: 'application/json',
			body: JSON.stringify({
				results: [
					{ id: 11, name: 'Besluit.pdf', mimetype: 'application/pdf', size: 2048, downloadUrl: PDF_URL },
					{ id: 12, name: 'Afvalinzameling 2025.csv', mimetype: 'text/csv', size: CSV.length, downloadUrl: CSV_URL },
				],
			}),
		}))
		await page.route('**/s/def456/download/**', (route) => route.fulfill({ contentType: 'text/csv', body: CSV }))
		await page.goto(PAGE)
		await expect(page.getByRole('button', { name: 'Besluit.pdf' })).toBeVisible()
		expect(await page.evaluate(() => Boolean(window.OCA && window.OCA.Viewer))).toBe(false)
	})

	test('a PDF opens in a new tab from its download URL', async ({ page }) => {
		// Headless Chromium saves a PDF instead of showing it, so the tab is read
		// where it is asked for: the window.open call and its target.
		await page.evaluate(() => {
			window.__opened = []
			window.open = (url, target, features) => {
				window.__opened.push({ url: String(url), target, features })
				return null
			}
		})
		await page.getByRole('button', { name: 'Besluit.pdf' }).click()
		const opened = await page.evaluate(() => window.__opened)
		expect(opened).toHaveLength(1)
		expect(new URL(opened[0].url, page.url()).pathname).toBe(PDF_URL)
		expect(opened[0].target).toBe('_blank')
		expect(opened[0].features).toContain('noopener')
		await expect(page.getByTestId('cn-file-preview')).toHaveCount(0)
	})

	test('a CSV opens in the preview with its first rows', async ({ page, context }) => {
		let opened = false
		context.on('page', () => {
			opened = true
		})
		await page.getByRole('button', { name: 'Afvalinzameling 2025.csv' }).click()
		const preview = page.getByTestId('cn-file-preview')
		await expect(preview).toBeVisible()
		await expect(preview).toContainText('wijk')
		await expect(preview).toContainText('Wijk 1')
		await expect(page.getByTestId('cn-file-preview-count')).toBeVisible()
		expect(opened).toBe(false)
	})
})
