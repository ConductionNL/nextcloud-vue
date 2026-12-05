// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// Manifest labels in another language (manifest-i18n-labels task 5), in a
// browser: the real CnAppRoot with a manifest written in Dutch and English
// labels in its `i18n` block, `language="en"`, and routes built from the
// manifest's pages. The index, the detail and the form page render in
// English; a label without a translation stays as written and carries
// lang="nl"; with `language="nl"` (the source) the manifest is skipped.
//
// @spec openspec/specs/manifest-i18n/spec.md

import { expect, test } from '@playwright/test'

const SCHEMA = {
	id: 7,
	slug: 'aanvraag',
	title: 'Aanvraag',
	properties: { titel: { type: 'string', title: 'Titel' }, status: { type: 'string', title: 'Status' } },
}
const RECORD = {
	id: 'a1',
	titel: 'Kap van een eik aan de Dorpsstraat',
	status: 'ingediend',
	'@self': { id: 'a1', register: 'vergunningen', schema: 'aanvraag', name: 'Kap van een eik aan de Dorpsstraat' },
}

/**
 * Answer OpenRegister's object API and the app's preferences as a seeded register would.
 *
 * @param {import('@playwright/test').Page} page The page.
 * @return {Promise<object[]>} The bodies posted to the form's endpoint.
 */
async function stubApi(page) {
	const posted = []
	const json = (body) => ({ contentType: 'application/json', body: JSON.stringify(body) })
	await page.route('**/apps/openregister/api/schemas/**', (route) => route.fulfill(json(SCHEMA)))
	await page.route('**/apps/openregister/api/objects/vergunningen/aanvraag?**', (route) => route.fulfill(json({ results: [RECORD], total: 1, page: 1, pages: 1 })))
	await page.route('**/apps/openregister/api/objects/vergunningen/aanvraag/a1**', (route) => route.fulfill(json(RECORD)))
	await page.route('**/apps/vergunningen/api/**', (route) => route.fulfill(json({})))
	await page.route('**/api/aanvragen', (route) => {
		posted.push(route.request().postDataJSON())
		return route.fulfill({ status: 201, ...json({ id: 'a2' }) })
	})
	return posted
}

test.describe('manifest labels in English from a Dutch manifest', () => {
	test('the index page: menu, title, columns and row actions translated, the untranslated label marked Dutch', async ({ page }) => {
		await stubApi(page)
		await page.goto('/?manifesti18n=1#/')

		const nav = page.locator('.app-navigation')
		await expect(nav.getByText('Applications', { exact: true })).toBeVisible()
		await expect(nav.getByText('New application', { exact: true })).toBeVisible()
		await expect(nav.getByText('Aanvragen', { exact: true })).toHaveCount(0)

		await expect(page.getByRole('heading', { name: 'Applications' })).toBeVisible()
		await expect(page.getByRole('cell', { name: 'Kap van een eik aan de Dorpsstraat' })).toBeVisible()
		const headers = page.locator('thead th')
		await expect(headers.filter({ hasText: 'Title' })).toHaveCount(1)
		await expect(headers.filter({ hasText: 'Titel' })).toHaveCount(0)
		await expect(headers.filter({ hasText: 'Status' })).toHaveCount(1)

		await page.locator('tbody tr').first().getByRole('button', { name: /actions/i }).click()
		const approve = page.getByRole('menuitem', { name: 'Approve' })
		await expect(approve).toBeVisible()
		await expect(page.getByRole('menuitem', { name: 'Goedkeuren' })).toHaveCount(0)
		// The fallback is per label: "Intrekken" has no English and is marked as Dutch.
		const withdraw = page.getByRole('menuitem', { name: 'Intrekken' })
		await expect(withdraw).toBeVisible()
		await expect(page.locator('[lang="nl"]').filter({ hasText: 'Intrekken' })).toHaveCount(1)
		await expect(page.locator('[lang="nl"]').filter({ hasText: 'Approve' })).toHaveCount(0)
	})

	test('the detail page: page title and field labels translated', async ({ page }) => {
		await stubApi(page)
		await page.goto('/?manifesti18n=1#/aanvragen/a1')

		await expect(page.getByText('Kap van een eik aan de Dorpsstraat').first()).toBeVisible()
		const main = page.locator('#app-content-vue, .app-content').first()
		await expect(main.getByText('Application', { exact: true }).first()).toBeVisible()
		await expect(main.getByText('Aanvraag', { exact: true })).toHaveCount(0)
		await expect(main.getByText('Title', { exact: true }).first()).toBeVisible()
		await expect(main.getByText('Titel', { exact: true })).toHaveCount(0)
	})

	test('the form page: labels, help, options, submit and success translated; the answer keeps the written option', async ({ page }) => {
		const posted = await stubApi(page)
		await page.goto('/?manifesti18n=1#/nieuw')

		await expect(page.getByRole('heading', { name: 'New application' })).toBeVisible()
		await expect(page.getByText('Short, as on the letter')).toBeVisible()
		await page.getByLabel('Description').fill('Kap van een eik')
		await expect(page.getByText('Omschrijving', { exact: true })).toHaveCount(0)

		const kind = page.getByRole('combobox', { name: 'Kind' })
		await kind.click()
		await expect(page.getByRole('option')).toHaveText(['Tree felling permit', 'Event permit'])
		await page.getByRole('option').filter({ hasText: 'Tree felling permit' }).click()

		await page.getByRole('button', { name: 'Submit' }).click()
		await expect(page.getByText('Thank you, your application has been received.')).toBeVisible()
		expect(posted).toHaveLength(1)
		expect(posted[0].titel).toBe('Kap van een eik')
		expect(posted[0].soort).toBe('Kapvergunning')
	})

	test('in the source language the manifest is skipped and labels show as written', async ({ page }) => {
		await stubApi(page)
		await page.goto('/?manifesti18n=1&lang=nl#/')

		const nav = page.locator('.app-navigation')
		await expect(nav.getByText('Aanvragen', { exact: true })).toBeVisible()
		await expect(nav.getByText('Applications', { exact: true })).toHaveCount(0)
		await expect(page.locator('thead th').filter({ hasText: 'Titel' })).toHaveCount(1)
		await expect(page.locator('[lang="nl"]')).toHaveCount(0)
	})
})
