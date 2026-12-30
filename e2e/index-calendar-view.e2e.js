// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// The index page's calendar view mode in a real browser: the toggle switches
// a list to Calendar, the month moves forward, and an entry opens its record.
//
// @spec openspec/specs/index-page/spec.md#requirement-the-index-page-offers-a-calendar-view-mode

import { expect, test } from '@playwright/test'

test('switches to Calendar, moves a month and opens an entry', async ({ page }) => {
	await page.goto('/?indexcalendar=1')
	await expect(page.getByText('Intake Jansen').first()).toBeVisible()

	await page.getByRole('button', { name: 'Calendar' }).first().click()
	const calendar = page.locator('.cn-object-calendar')
	await expect(calendar).toBeVisible()
	await expect(calendar.locator('.cn-object-calendar__event', { hasText: 'Intake Jansen' })).toBeVisible()
	await expect(calendar.locator('.cn-object-calendar__event', { hasText: 'Hoorzitting De Vries' })).toHaveCount(0)

	const title = calendar.locator('.cn-object-calendar__title')
	const before = await title.textContent()
	await calendar.getByRole('button', { name: 'Next month' }).click()
	await expect(title).not.toHaveText(before)

	const entry = calendar.locator('.cn-object-calendar__event', { hasText: 'Hoorzitting De Vries' })
	await expect(entry).toBeVisible()
	await entry.click()
	await expect(page.getByTestId('calendar-opened')).toHaveText('Hoorzitting De Vries')
})
