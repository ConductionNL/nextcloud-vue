// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// CnApiReference (openapi-reference-component task 4): the reference loads
// nothing from outside the instance. The fixture names an external `$ref`
// (https://example.org/bag.json) and an image in a description
// (https://example.org/p.png). Every request the page makes is recorded while
// the reader opens calls and filters; none may leave for another host.

import { expect, test } from '@playwright/test'

const PAGE = '/?apiref=1'

test.describe('api reference', () => {
	test('opens calls and filters without a request to another host', async ({ page, baseURL }) => {
		const own = new URL(baseURL).host
		const foreign = []
		page.on('request', (request) => {
			const url = new URL(request.url())
			if (url.protocol.startsWith('http') && url.host !== own) {
				foreign.push(request.url())
			}
		})

		await page.goto(PAGE)
		const reference = page.getByTestId('cn-api-reference')
		await expect(reference).toBeVisible()
		await expect(reference.getByRole('heading', { level: 2, name: 'Vergunningen 1.4.0' })).toBeVisible()

		// The description with an image renders as written text.
		await expect(reference).toContainText('![x](https://example.org/p.png)')
		await expect(page.locator('img[src*="example.org"]')).toHaveCount(0)

		// Open every call: the one returning an address shows the external reference unloaded.
		const toggles = reference.locator('.cn-api-operation__toggle')
		const count = await toggles.count()
		expect(count).toBeGreaterThan(1)
		for (let i = 0; i < count; i++) {
			await toggles.nth(i).click()
			await expect(toggles.nth(i)).toHaveAttribute('aria-expanded', 'true')
		}
		await expect(reference.getByText('External reference, not loaded').first()).toBeVisible()

		// Filter to the delete calls; the status line counts them.
		const status = page.getByTestId('cn-api-reference-status')
		await expect(status).toContainText(`${count} of ${count} calls`)
		await page.getByLabel('Filter calls').fill('DELETE')
		await expect(status).toContainText(`of ${count} calls`)
		await expect(status).not.toContainText(`${count} of ${count}`)
		for (const method of await reference.locator('.cn-api-operation__method').allTextContents()) {
			expect(method.trim().toUpperCase()).toBe('DELETE')
		}

		// Let anything late (an image, a lazy fetch) start before the verdict.
		await page.waitForLoadState('networkidle')
		expect(foreign).toEqual([])
	})

	test('a call opens from the keyboard', async ({ page }) => {
		await page.goto(PAGE)
		const first = page.locator('.cn-api-operation__toggle').first()
		await first.focus()
		await page.keyboard.press('Enter')
		await expect(first).toHaveAttribute('aria-expanded', 'true')
		await expect(page.locator(`#${await first.getAttribute('aria-controls')}`)).toBeVisible()
	})

	test('downloads the file under its name with its version', async ({ page }) => {
		await page.goto(PAGE)
		const [download] = await Promise.all([
			page.waitForEvent('download'),
			page.getByTestId('cn-api-reference-download').click(),
		])
		expect(download.suggestedFilename()).toBe('vergunningen-1.4.0.openapi.json')
		const body = JSON.parse(await (await download.createReadStream()).toArray().then((c) => Buffer.concat(c).toString('utf8')))
		expect(body.info.version).toBe('1.4.0')
	})
})
