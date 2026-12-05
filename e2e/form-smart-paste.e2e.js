// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// Paste to fill on CnFormPage (form-smart-paste task 4), in a browser: a stub
// handler proposes values, three allowed empty fields fill as suggestions, the
// field that is not allowed stays empty, a typed value is kept, and nothing is
// submitted until the clerk clicks Submit.

import { expect, test } from '@playwright/test'

const PAGE = '/?smartpaste=1'
const EMAIL = 'Met vriendelijke groet,\nInes de Vries\nKerkstraat 1, Zuiddrecht\n030 123 4567'

/**
 * Open Paste to fill, paste the email and click Fill.
 *
 * @param {import('@playwright/test').Page} page The page.
 * @return {Promise<void>}
 */
async function pasteAndFill(page) {
	await page.getByTestId('cn-form-page-smart-paste').click()
	await page.getByTestId('cn-smart-paste-text').fill(EMAIL)
	await page.getByTestId('cn-smart-paste-fill').click()
	await expect(page.getByTestId('cn-smart-paste-text')).toBeHidden()
}

test.describe('form smart paste', () => {
	test('fills three fields as suggestions and submits only on Submit', async ({ page }) => {
		await page.goto(PAGE)
		await pasteAndFill(page)

		await expect(page.getByLabel('Naam', { exact: true })).toHaveValue('Ines de Vries')
		await expect(page.getByLabel('Adres', { exact: true })).toHaveValue('Kerkstraat 1, Zuiddrecht')
		await expect(page.getByLabel('Telefoon', { exact: true })).toHaveValue('030 123 4567')
		await expect(page.getByLabel('Opmerking', { exact: true })).toHaveValue('')
		await expect(page.getByTestId('cn-form-page-suggested')).toHaveCount(3)
		await expect(page.getByTestId('cn-form-page-smart-paste-notice')).not.toHaveText('')

		// The handler saw the pasted text and the allowed fields only.
		const calls = JSON.parse(await page.getByTestId('sp-calls').textContent())
		expect(calls).toHaveLength(1)
		expect(calls[0].fields).toEqual(['naam', 'adres', 'telefoon'])
		expect(calls[0].text).toBe(EMAIL)

		// Nothing was submitted by the fill.
		await expect(page.getByTestId('sp-result')).toHaveText('none')
		await page.getByRole('button', { name: 'Submit' }).click()
		await expect(page.getByTestId('sp-result')).not.toHaveText('none')
		const submitted = JSON.parse(await page.getByTestId('sp-result').textContent())
		expect(submitted.naam).toBe('Ines de Vries')
		expect(submitted.telefoon).toBe('030 123 4567')
		expect(submitted.opmerking || '').toBe('')
	})

	test('keeps a value the clerk typed', async ({ page }) => {
		await page.goto(PAGE)
		await page.getByLabel('Telefoon', { exact: true }).fill('06 1234 5678')
		await pasteAndFill(page)

		await expect(page.getByLabel('Telefoon', { exact: true })).toHaveValue('06 1234 5678')
		await expect(page.getByLabel('Naam', { exact: true })).toHaveValue('Ines de Vries')
		await expect(page.getByTestId('cn-form-page-suggested')).toHaveCount(2)
	})

	test('a public form never offers it', async ({ page }) => {
		await page.goto(`${PAGE}&public=1`)
		await expect(page.getByLabel('Naam', { exact: true })).toBeVisible()
		await expect(page.getByTestId('cn-form-page-smart-paste')).toHaveCount(0)
	})
})
