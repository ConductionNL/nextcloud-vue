// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// The review lists a list answer item by item, in a real browser: a journey
// resumed on its review step with two products shows both blocks with the
// type each is filed as, and Change on an item goes back to the list step.
//
// @spec openspec/specs/journey-runtime/spec.md#requirement-the-review-lists-a-list-answer-item-by-item

import { expect, test } from '@playwright/test'

// OpenRegister's `GET …/journeys/{id}/runs/resume?run=` answer: flat answers
// and the step the run reached.
const run = {
	journey: 'multi',
	run: 'run-review',
	step: 'check',
	fields: [],
	answers: { producten: [{ product: 'pv', kenteken: 'AB-12-CD' }, { product: 'ac' }] },
}

test.beforeEach(async ({ page }) => {
	await page.route('**/journeys/multi/runs/resume**', (route) => route.fulfill({ json: run }))
})

test('a journey with two products shows both blocks with their type values', async ({ page }) => {
	await page.goto('/?journeyreview=1')
	const review = page.locator('[data-testid="cn-journey-review"]')
	await expect(review).toBeVisible()
	await expect(review).toContainText('2 products')
	await expect(review).toContainText('Parkeervergunning')
	await expect(review).toContainText('Afvalcontainer')
	await expect(review).toContainText('AB-12-CD')
	await expect(review).toContainText('PV')
	await expect(review).toContainText('AC')
	await expect(page.locator('#cn-journey-blocked')).toHaveCount(0)
})

test('Change on an item returns to the list step', async ({ page }) => {
	await page.goto('/?journeyreview=1')
	const review = page.locator('[data-testid="cn-journey-review"]')
	await expect(review).toBeVisible()
	await review.getByRole('button', { name: /Change/ }).last().click()
	await expect(review).toHaveCount(0)
	await expect(page.locator('.cn-journey__title')).toHaveText('Products')
})
