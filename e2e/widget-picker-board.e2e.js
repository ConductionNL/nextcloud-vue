/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnWidgetPicker measured against board LpChooseWidget (dialog-shell 5.2):
 * the 1120 px window with the kicker 22 px under its top, a 180 px kinds column 20 px from the cards, four cards
 * a row 10 px apart, and Cancel then Add widget at the foot.
 */
import { expect, test } from '@playwright/test'

test('the picker lays out as board LpChooseWidget', async ({ page }) => {
	await page.setViewportSize({ width: 1440, height: 1200 })
	await page.goto('/?l8=widget-picker-board&look=board')
	const picker = page.getByTestId('cn-widget-picker')
	await expect(picker.locator('.cn-widget-picker__kind').first()).toBeVisible()

	const box = async (locator) => (await locator.boundingBox())
	const windowBox = await box(page.locator('.cn-widget-picker .modal-container, .modal-container').first())
	expect(Math.round(windowBox.width)).toBe(1120)

	const kicker = await box(page.locator('.cn-dialog-header__kicker').first())
	expect(Math.round(kicker.y - windowBox.y)).toBe(22)

	const kinds = await box(picker.locator('.cn-widget-picker__kinds'))
	expect(Math.round(kinds.width)).toBe(180)

	const cards = picker.locator('.cn-widget-picker__section').first().locator('li')
	const first = await box(cards.nth(0))
	const second = await box(cards.nth(1))
	const fourth = await box(cards.nth(3))
	expect(Math.round(first.x - (kinds.x + kinds.width))).toBe(20)
	expect(Math.round(second.x - (first.x + first.width))).toBe(10)
	expect(Math.round(fourth.y)).toBe(Math.round(first.y))

	const buttons = picker.locator('.dialog__actions button')
	await expect(buttons).toHaveText(['Cancel', 'Add widget'])
	expect(Math.round((await box(buttons.nth(1))).height)).toBe(40)
})
