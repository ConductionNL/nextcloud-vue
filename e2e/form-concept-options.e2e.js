// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// A coded field (form-options-from-concept-scheme task 4), in a browser: a
// schema property naming a concept scheme becomes a select whose options come
// from OpenRegister's vocabulary options route, in its order and with its
// labels, and the dialog saves the chosen concept's uri.

import { expect, test } from '@playwright/test'

const PAGE = '/?conceptopts=1'
const OPTIONS = {
	scheme: { slug: 'woo-categorieen', title: 'Woo-categorieën' },
	results: [
		{ value: 'https://identifier.overheid.nl/tooi/def/thes/kern/c_3baef532', label: 'Wetten en algemeen verbindende voorschriften', notation: '1a' },
		{ value: 'https://identifier.overheid.nl/tooi/def/thes/kern/c_99a836c7', label: 'Overige besluiten van algemene strekking', notation: '1b' },
		{ value: 'https://identifier.overheid.nl/tooi/def/thes/kern/c_40a05794', label: 'Ontwerpen van wet- en regelgeving met adviesaanvraag', notation: '1c' },
	],
}

test.describe('form options from a concept scheme', () => {
	test('lists the scheme\'s options and saves the chosen uri', async ({ page }) => {
		const asked = []
		await page.route('**/api/vocabulary/options**', (route) => {
			asked.push(Object.fromEntries(new URL(route.request().url()).searchParams))
			return route.fulfill({ contentType: 'application/json', body: JSON.stringify(OPTIONS) })
		})
		await page.goto(PAGE)

		await page.getByLabel('Titel').fill('Besluit over de Kerkstraat')
		const select = page.getByRole('combobox', { name: 'Categorie' })
		await expect(select).toBeVisible()
		await select.click()

		const options = page.getByRole('option')
		await expect(options).toHaveCount(3)
		await expect(options).toHaveText([
			'Wetten en algemeen verbindende voorschriften',
			'Overige besluiten van algemene strekking',
			'Ontwerpen van wet- en regelgeving met adviesaanvraag',
		])
		await page.getByRole('option', { name: 'Overige besluiten van algemene strekking' }).click()

		expect(asked.length).toBeGreaterThan(0)
		expect(asked[0].schema).toBe('42')
		expect(asked[0].property).toBe('category')

		await page.locator('button', { hasText: 'Create' }).click()
		await expect(page.getByTestId('co-result')).not.toHaveText('none')
		const saved = JSON.parse(await page.getByTestId('co-result').textContent())
		expect(saved.category).toBe('https://identifier.overheid.nl/tooi/def/thes/kern/c_99a836c7')
	})

	test('falls back to a text input when the route fails', async ({ page }) => {
		await page.route('**/api/vocabulary/options**', (route) => route.fulfill({ status: 500, body: '' }))
		await page.goto(PAGE)
		await expect(page.getByLabel('Titel')).toBeVisible()
		await expect(page.getByRole('combobox', { name: 'Categorie' })).toHaveCount(0)
		await expect(page.getByRole('textbox', { name: 'Categorie' })).toBeVisible()
	})
})
