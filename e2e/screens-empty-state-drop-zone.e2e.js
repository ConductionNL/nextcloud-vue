// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// Only a drop zone is dashed (screens-empty-state-parity task 3): a board-look
// files tab with no files and upload allowed shows one dashed drop zone (2px
// dashed, radius 12px, padding 22px, a 28px icon, a 15px/700 line and a 14px
// grey sentence) and no second empty state. A read-only folder keeps the
// plain empty state.
//
// @spec openspec/changes/screens-empty-state-parity/specs/empty-state/spec.md#requirement-only-a-drop-zone-is-dashed

import { expect, test } from '@playwright/test'

/**
 * Open the files tab over an empty object folder.
 *
 * @param {import('@playwright/test').Page} page The page.
 * @param {boolean} canChange Whether the user may add files.
 */
async function openEmpty(page, canChange) {
	await page.route('**/apps/openregister/api/**', (route) => {
		const url = new URL(route.request().url())
		if (url.pathname.endsWith('/folder')) {
			return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ path: '', folderId: 100, canChange, entries: [] }) })
		}
		return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ results: [] }) })
	})
	await page.goto('/?filestabor=1&look=board', { waitUntil: 'domcontentloaded', timeout: 90_000 })
}

test('an empty, writable files tab shows one dashed drop zone', async ({ page }) => {
	await openEmpty(page, true)
	const zone = page.getByTestId('cn-files-browser-dropzone')
	await expect(zone).toBeVisible({ timeout: 60_000 })
	await expect(page.locator('.cn-files-browser__state')).toHaveCount(0)

	const style = await zone.evaluate((el) => {
		const cs = getComputedStyle(el)
		return { border: cs.borderTopStyle, width: cs.borderTopWidth, radius: cs.borderTopLeftRadius, padding: cs.paddingTop }
	})
	expect(style).toEqual({ border: 'dashed', width: '2px', radius: '12px', padding: '22px' })

	const icon = await zone.locator('.cn-files-browser__dropzone-icon svg').boundingBox()
	expect(Math.round(icon.height)).toBe(28)
	const line = await zone.locator('.cn-files-browser__dropzone-line').evaluate((el) => [getComputedStyle(el).fontSize, getComputedStyle(el).fontWeight])
	expect(line).toEqual(['15px', '700'])
	expect(await zone.locator('.cn-files-browser__dropzone-hint').evaluate((el) => getComputedStyle(el).fontSize)).toBe('14px')
})

test('a read-only empty folder keeps the empty state and draws no drop zone', async ({ page }) => {
	await openEmpty(page, false)
	await expect(page.locator('.cn-files-browser__state')).toBeVisible({ timeout: 60_000 })
	await expect(page.getByTestId('cn-files-browser-dropzone')).toHaveCount(0)
})
