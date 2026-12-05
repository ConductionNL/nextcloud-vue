// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// @spec openspec/changes/layout-phone-width/specs/phone-width-layout/spec.md#requirement-forms-are-full-screen-at-phone-width
//
// A detail page at 360 by 740 stacks its header, tabs and widgets in one
// column without sideways scrolling, in the board look and the Nextcloud
// look (screens-relation-pages harness with `&phone=1`, the box following
// the window). jsdom computes no layout, so only a browser can measure it.

import { expect, test } from '@playwright/test'

test.describe.configure({ mode: 'serial', timeout: 150_000 })

for (const plain of [false, true]) {
	test(`the ${plain ? 'Nextcloud' : 'board'} look detail page fits 360px in one column`, async ({ page }) => {
		await page.route('**/apps/openregister/api/objects/**', (route) => route.fulfill({ json: { results: [], total: 0 } }))
		await page.setViewportSize({ width: 360, height: 740 })
		await page.goto(`/?relation=person&phone=1${plain ? '&plain=1' : ''}`, { waitUntil: 'domcontentloaded', timeout: 120_000 })
		await expect(page.locator('[data-testid="relation-box"] .cn-tabs__nav').first()).toBeVisible({ timeout: 120_000 })
		await expect(page.locator('.cn-detail-page h1, .cn-detail-page h2').first()).toBeVisible()

		const m = await page.evaluate(() => {
			const vw = window.innerWidth
			const outside = [...document.querySelectorAll('.cn-detail-page *')]
				.filter((el) => {
					const r = el.getBoundingClientRect()
					return r.width > 0 && r.right > vw + 1
				})
				.map((el) => el.className.toString())
			return { overflow: document.documentElement.scrollWidth - vw, outside }
		})
		expect(m.overflow).toBeLessThanOrEqual(0)
		expect(m.outside).toEqual([])
	})
}
