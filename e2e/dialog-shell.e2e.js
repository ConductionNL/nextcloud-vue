// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// The dialog shell's browser journeys (dialog-shell 5.3, the scenarios tagged
// `@e2e` in its dialog-system delta): the kicker above the title with the close
// button on the title line, one scroll in the body, Cancel then Save at the end
// of the footer, a danger confirm that opens on Cancel, the accessible name, and
// a focus trap that hands the focus back to the trigger. In both looks.
//
// WHY PLAYWRIGHT: line placement, which element scrolls, real focus movement
// and the computed accessible name are browser behaviour jsdom does not do.

import { expect, test } from '@playwright/test'

test.describe.configure({ mode: 'serial', timeout: 120_000 })

/**
 * Open the harness in a look and wait for its triggers.
 *
 * @param {import('@playwright/test').Page} page The page.
 * @param {string} look `nextcloud` or `board`.
 * @return {Promise<void>}
 */
async function openHarness(page, look) {
	await page.setViewportSize({ width: 1280, height: 600 })
	await page.goto(`/?l8=dialog-shell-journeys&look=${look}`, { waitUntil: 'domcontentloaded', timeout: 90_000 })
	await expect(page.getByTestId('open-widget-dialog')).toBeVisible({ timeout: 60_000 })
}

/**
 * The vertical centre of a box.
 *
 * @param {{y: number, height: number}} box The box.
 * @return {number} Its centre.
 */
const middle = (box) => box.y + box.height / 2

for (const look of ['nextcloud', 'board']) {
	test(`${look}: the widget dialog shows the dashboard name above its title and the close button on the title line`, async ({ page }) => {
		await openHarness(page, look)
		await page.getByTestId('open-widget-dialog').click()
		const dialog = page.getByRole('dialog')
		const kicker = dialog.getByTestId('cn-dialog-eyebrow')
		const title = dialog.getByTestId('cn-dialog-title')
		const close = dialog.locator('.cn-dialog-header__close')
		await expect(kicker).toHaveText('My Dashboard')
		await expect(title).toHaveText('Configure widget')

		const kickerBox = await kicker.boundingBox()
		const titleBox = await title.boundingBox()
		const closeBox = await close.boundingBox()
		expect(kickerBox.y + kickerBox.height).toBeLessThanOrEqual(titleBox.y + 1)
		expect(Math.abs(kickerBox.x - titleBox.x)).toBeLessThan(1)
		// The close button shares the title's line, at the end of the header.
		expect(closeBox.y).toBeLessThan(middle(titleBox))
		expect(closeBox.y + closeBox.height).toBeGreaterThan(middle(titleBox))
		expect(closeBox.x).toBeGreaterThan(titleBox.x + titleBox.width)
	})

	test(`${look}: a long form dialog scrolls in its body only, title and footer stay in view`, async ({ page }) => {
		await openHarness(page, look)
		await page.getByTestId('open-widget-dialog').click()
		const dialog = page.getByRole('dialog')
		const title = dialog.getByTestId('cn-dialog-title')
		const save = dialog.getByTestId('cn-dialog-primary')
		await expect(save).toBeVisible()

		const scrolling = await page.evaluate(() => {
			const root = document.querySelector('[role="dialog"]')
			return [root, ...root.querySelectorAll('*')].filter((el) => {
				const style = getComputedStyle(el)
				return /(auto|scroll)/.test(style.overflowY) && el.scrollHeight > el.clientHeight + 1
			}).map((el) => el.className.toString())
		})
		expect(scrolling).toHaveLength(1)
		expect(scrolling[0]).toContain('dialog__content')

		const before = { title: await title.boundingBox(), save: await save.boundingBox() }
		await page.locator('.dialog__content').evaluate((el) => {
			el.scrollTop = el.scrollHeight
		})
		await page.waitForTimeout(100)
		const after = { title: await title.boundingBox(), save: await save.boundingBox() }
		expect(Math.abs(after.title.y - before.title.y)).toBeLessThan(1)
		expect(Math.abs(after.save.y - before.save.y)).toBeLessThan(1)
		await expect(title).toBeInViewport()
		await expect(save).toBeInViewport()
	})

	test(`${look}: the widget dialog footer reads Cancel then Save at its end`, async ({ page }) => {
		await openHarness(page, look)
		await page.getByTestId('open-widget-dialog').click()
		const dialog = page.getByRole('dialog')
		const cancel = dialog.locator('[data-cn-dialog-cancel]')
		const save = dialog.getByTestId('cn-dialog-primary')
		await expect(cancel).toHaveText('Cancel')
		await expect(save).toHaveText('Save')

		const cancelBox = await cancel.boundingBox()
		const saveBox = await save.boundingBox()
		const dialogBox = await page.locator('.modal-container').boundingBox()
		expect(cancelBox.x + cancelBox.width).toBeLessThanOrEqual(saveBox.x + 1)
		expect(Math.abs(middle(cancelBox) - middle(saveBox))).toBeLessThan(2)
		// The pair sits at the end of the footer: Save's right edge near the dialog's.
		expect(dialogBox.x + dialogBox.width - (saveBox.x + saveBox.width)).toBeLessThan(48)
		expect(saveBox.x - dialogBox.x).toBeGreaterThan(dialogBox.width / 2)
	})

	test(`${look}: opening the delete dashboard confirm puts the focus on Cancel and shows Delete dashboard in the danger fill`, async ({ page }) => {
		await openHarness(page, look)
		await page.getByTestId('open-delete-dialog').click()
		const dialog = page.getByRole('dialog')
		const cancel = dialog.locator('[data-cn-dialog-cancel]')
		const primary = dialog.getByTestId('cn-dialog-primary')
		await expect(primary).toHaveText('Delete dashboard')
		await expect(cancel).toBeFocused()
		await expect(primary).toHaveClass(/error/)

		// The danger fill is the error colour, not the primary colour.
		const colours = await primary.evaluate((el) => {
			const probe = document.createElement('span')
			probe.style.backgroundColor = 'var(--color-error)'
			document.body.appendChild(probe)
			const error = getComputedStyle(probe).backgroundColor
			probe.style.backgroundColor = 'var(--color-primary-element)'
			const brand = getComputedStyle(probe).backgroundColor
			probe.remove()
			return { fill: getComputedStyle(el).backgroundColor, error, brand }
		})
		expect(colours.fill).not.toBe(colours.brand)
		expect(colours.fill).not.toBe('rgba(0, 0, 0, 0)')
	})

	test(`${look}: the open dialog's accessible name is its title only`, async ({ page }) => {
		await openHarness(page, look)
		await page.getByTestId('open-widget-dialog').click()
		await expect(page.getByRole('dialog', { name: 'Configure widget', exact: true })).toBeVisible()
		const labelledBy = await page.getByRole('dialog').getAttribute('aria-labelledby')
		const titleId = await page.getByTestId('cn-dialog-title').getAttribute('id')
		expect(labelledBy).toBe(titleId)
	})

	test(`${look}: the focus stays in the dialog and returns to the trigger`, async ({ page }) => {
		await openHarness(page, look)
		const trigger = page.getByTestId('open-delete-dialog')
		await trigger.click()
		const dialog = page.getByRole('dialog')
		await expect(dialog.locator('[data-cn-dialog-cancel]')).toBeFocused()

		for (let i = 0; i < 8; i++) {
			await page.keyboard.press('Tab')
			// Polled: the shell hands the trap's first focus back to Cancel, which can land a tick later.
			await expect.poll(() => page.evaluate(() => Boolean(document.activeElement?.closest('[role="dialog"]')))).toBe(true)
		}

		await page.keyboard.press('Escape')
		await expect(dialog).toHaveCount(0)
		await expect(trigger).toBeFocused()
	})
}
