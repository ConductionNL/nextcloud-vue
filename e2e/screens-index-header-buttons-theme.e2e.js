// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// screens-index-header-buttons-parity, task 2: under a theme that restyles
// every Nextcloud button with `!important` (as the nldesign theme does), the
// board look's index header keeps the board's buttons: 40px high, an 8px
// radius, Download with a 1px border, the primary button without one. jsdom
// cannot resolve the cascade, so this runs on the real CnIndexPage
// (ScreensIndexHarness.vue, ?screensindex=table), with a control without the
// board look where the theme wins.
//
// @spec openspec/specs/index-list-board-look/spec.md#requirement-the-header-buttons-keep-the-board-button-under-any-theme

import { expect, test } from '@playwright/test'

test.describe.configure({ mode: 'serial', timeout: 180_000 })

/** A theme that styles every button with `!important`, in loud values. */
const BUTTON_THEME_CSS = `
.button-vue, button {
	height: 48px !important;
	min-height: 48px !important;
	padding: 12px 24px !important;
	border: 3px solid rgb(255, 0, 0) !important;
	border-radius: 0 !important;
	background: rgb(0, 0, 255) !important;
}
`

/**
 * @param {import('@playwright/test').Page} page The page.
 * @param {string} query The harness query.
 * @return {Promise<object>} The computed styles of the two header buttons.
 */
async function headerButtons(page, query) {
	await page.setViewportSize({ width: 1440, height: 900 })
	await page.goto('/' + query, { waitUntil: 'domcontentloaded', timeout: 120_000 })
	const bar = page.locator('[data-testid="cn-index-header-buttons"]')
	await expect(bar.getByText('Download')).toBeVisible({ timeout: 120_000 })
	await page.addStyleTag({ content: BUTTON_THEME_CSS })
	return page.evaluate(() => {
		const read = (text) => {
			const label = [...document.querySelectorAll('[data-testid="cn-index-header-buttons"] .button-vue')]
				.find((el) => el.textContent.trim() === text)
			const s = getComputedStyle(label)
			return { height: s.height, radius: s.borderTopLeftRadius, border: s.borderTopWidth, background: s.backgroundColor }
		}
		return { download: read('Download'), primary: read('New case') }
	})
}

test.describe('the index header buttons under a theme that styles every button', () => {
	test('keep the board button in the board look', async ({ page }) => {
		const { download, primary } = await headerButtons(page, '?screensindex=table')
		for (const button of [download, primary]) {
			expect(button.height).toBe('40px')
			expect(button.radius).toBe('8px')
			expect(button.background).not.toBe('rgb(0, 0, 255)')
		}
		expect(download.border).toBe('1px')
		expect(primary.border).toBe('0px')
	})

	test('take the theme without the board look (control)', async ({ page }) => {
		const { download, primary } = await headerButtons(page, '?screensindex=table&plain=1')
		for (const button of [download, primary]) {
			expect(button.height).toBe('48px')
			expect(button.radius).toBe('0px')
			expect(button.border).toBe('3px')
		}
	})
})
