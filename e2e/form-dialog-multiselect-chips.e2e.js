// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// Long labels in a multiselect must stay whole chips.
//
// Found in the KvK movie review (3 Dec 2026): dossiq's Edit case, field
// 'Sbi activiteiten', held three long SBI labels. NcSelect draws a chosen
// value as a chip of fixed height, and CnFormDialog's option text wraps (it
// has to, in the dropdown list), so each long label became two or three lines
// inside a one-line chip and spilled over the chips under it.
//
// jsdom has no layout, so only a real browser can say whether two chips
// overlap. Every assertion below reads bounding boxes out of Chromium.

import { expect, test } from '@playwright/test'

const CHIP = '.cn-form-dialog__select-wrapper .vs__selected'

/**
 * Read every chip's box and its text's box.
 *
 * @param {import('@playwright/test').Page} page The harness page.
 * @return {Promise<object[]>} One entry per chip.
 */
function readChips(page) {
	return page.evaluate((sel) => [...document.querySelectorAll(sel)].map((chip) => {
		const r = chip.getBoundingClientRect()
		const text = chip.querySelector('.cn-form-dialog__option')
		const t = text.getBoundingClientRect()
		const field = chip.closest('.vs__selected-options').getBoundingClientRect()
		return {
			x: r.x,
			y: r.y,
			w: r.width,
			h: r.height,
			textTop: t.top,
			textBottom: t.bottom,
			fieldLeft: field.left,
			fieldRight: field.right,
			whiteSpace: getComputedStyle(text).whiteSpace,
			title: text.getAttribute('title'),
		}
	}), CHIP)
}

/**
 * Whether two boxes overlap by more than a rounding pixel.
 *
 * @param {object} a A box.
 * @param {object} b Another box.
 * @return {boolean} True when they overlap.
 */
function overlaps(a, b) {
	return a.x + a.w > b.x + 1 && b.x + b.w > a.x + 1 && a.y + a.h > b.y + 1 && b.y + b.h > a.y + 1
}

for (const width of [1400, 900]) {
	test(`long multiselect labels stay whole, non-overlapping chips at ${width}px`, async ({ page }) => {
		await page.setViewportSize({ width, height: 900 })
		await page.goto('/?msellong=1')
		await expect(page.locator(CHIP)).toHaveCount(3, { timeout: 10_000 })

		const chips = await readChips(page)
		for (const c of chips) {
			// The text sits inside its chip.
			expect(c.textTop).toBeGreaterThanOrEqual(c.y - 1)
			expect(c.textBottom).toBeLessThanOrEqual(c.y + c.h + 1)
			// The chip stays inside the field.
			expect(c.x).toBeGreaterThanOrEqual(c.fieldLeft - 1)
			expect(c.x + c.w).toBeLessThanOrEqual(c.fieldRight + 1)
			// A shortened label is still readable in full.
			expect(c.title).toMatch(/^\d{5} /)
		}
		await page.screenshot({ path: test.info().outputPath('chips.png'), clip: { x: 0, y: 0, width, height: 600 } })
		for (let i = 0; i < chips.length; i++) {
			for (let j = i + 1; j < chips.length; j++) {
				expect(overlaps(chips[i], chips[j]), `chip ${i} overlaps chip ${j}`).toBe(false)
			}
		}
		// One line per chip, ellipsis when it does not fit.
		for (const c of chips) {
			expect(c.whiteSpace).toBe('nowrap')
		}
	})
}
