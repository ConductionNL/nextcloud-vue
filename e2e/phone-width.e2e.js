// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// @spec openspec/changes/layout-phone-width/specs/phone-width-layout/spec.md#requirement-the-phone-layout-is-checked-where-layout-exists
//
// The four page types this library draws, at 360 by 740: an index page with
// its table, a dashboard, a form dialog and a detail page. Each shows its
// first heading and nothing of it reaches past its own box sideways. The
// harness pads the page 24px, so the index page box is 312px (360 less the
// padding) and the check is made against each page's own box.
//
// WHY PLAYWRIGHT: widths and overflow are layout, which jsdom does not compute.

import { expect, test } from '@playwright/test'

test.describe.configure({ mode: 'serial', timeout: 150_000 })

const PAGES = [
	{ name: 'index page', query: '?screensindex=table&w=312', box: '[data-testid="screensindex-box"]', ready: '[data-testid="screensindex-box"] tbody tr' },
	{ name: 'dashboard', query: '?l4=phone-board', box: '.cn-dashboard-page', ready: '.cn-dashboard-page__kpi-cell' },
	{ name: 'form dialog', query: '?fd=1', box: '.modal-container', ready: '.modal-container .dialog__actions' },
	{ name: 'detail page', query: '?relation=person&phone=1', box: '[data-testid="relation-box"]', ready: '[data-testid="relation-box"] .cn-tabs__nav' },
]

for (const p of PAGES) {
	test(`the ${p.name} fits a 360px phone and shows its first heading`, async ({ page }) => {
		await page.route('**/apps/openregister/**', (route) => route.fulfill({ json: { value: 3, total: 0, results: [] } }))
		await page.setViewportSize({ width: 360, height: 740 })
		await page.goto('/' + p.query, { waitUntil: 'domcontentloaded', timeout: 120_000 })
		await page.locator(p.ready).first().waitFor({ state: 'visible', timeout: 120_000 })

		const m = await page.locator(p.box).first().evaluate((box) => {
			const edge = box.getBoundingClientRect().right
			// Visually hidden text (a clipped header row, screen-reader labels) has a box but is not seen.
			const seen = (el) => !el.closest('thead, .hidden-visually, [aria-hidden="true"]') && getComputedStyle(el).visibility !== 'hidden'
			const outside = [...box.querySelectorAll('*')]
				.filter((el) => {
					const r = el.getBoundingClientRect()
					return r.width > 0 && r.height > 0 && r.right > edge + 1 && seen(el)
				})
				.map((el) => `${el.tagName.toLowerCase()}.${el.className.toString().split(' ')[0]}`)
			const scrollers = [...box.querySelectorAll('*')]
				.filter((el) => /(auto|scroll)/.test(getComputedStyle(el).overflowX) && el.scrollWidth > el.clientWidth + 1)
				.map((el) => el.className.toString().split(' ')[0])
			const heading = [...box.querySelectorAll('h1, h2, h3, [role="heading"]')]
				.find((el) => el.getBoundingClientRect().height > 0 && seen(el))
			return {
				outside,
				scrollers,
				heading: heading ? heading.textContent.trim() : '',
				pageOverflow: document.documentElement.scrollWidth - window.innerWidth,
			}
		})
		expect(m.outside).toEqual([])
		expect(m.scrollers).toEqual([])
		expect(m.heading).not.toBe('')
		expect(m.pageOverflow).toBeLessThanOrEqual(0)
	})
}
