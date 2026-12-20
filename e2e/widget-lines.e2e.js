// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// widget-lines: in a dashboard card the dividers under the header and above
// the footer, and the separators between list rows, run from border to border,
// and the list sits against the card's sides (Ruben, 20 Dec 2026).
//
// WHY PLAYWRIGHT: borders, padding and scrollbars are layout, which jsdom does
// not compute.

import { expect, test } from '@playwright/test'

test.describe.configure({ timeout: 120_000 })

function task(uuid, title, overdue) {
	return {
		uuid,
		displayTitle: title,
		state: 'active',
		isTerminal: false,
		priority: 'normal',
		assignee: 'alice',
		subject: { uuid: 'o-' + uuid, register: 'dossiq', schema: 'case', title: 'Dossier ' + uuid },
		dueAt: '2026-09-04T17:00:00+02:00',
		overdue,
		daysUntilDue: overdue ? null : 3,
		daysOverdue: overdue ? 2 : null,
	}
}

test.beforeEach(async ({ page }) => {
	await page.route('**/apps/dashboard/api/v2/widget-items**', (route) => route.fulfill({
		status: 200,
		contentType: 'application/json',
		body: JSON.stringify({
			ocs: {
				meta: { status: 'ok', statuscode: 200 },
				data: { mail: { items: [1, 2, 3].map((i) => ({ title: 'Bericht ' + i, subtitle: 'Afzender ' + i, link: '/mail/' + i, iconUrl: '', sinceId: i })), emptyContentMessage: '' } },
			},
		}),
	}))
	await page.route('**/apps/openregister/api/flow-tasks**', (route) => route.fulfill({
		status: 200,
		contentType: 'application/json',
		body: JSON.stringify({ results: [task('t1', 'Beoordeel offerte', true), task('t2', 'Vraag stukken op', false)], total: 2 }),
	}))
	await page.setViewportSize({ width: 900, height: 600 })
	await page.goto('/?l4=widget-lines', { waitUntil: 'domcontentloaded', timeout: 90_000 })
})

/**
 * Edges of a card and of the lines drawn inside it.
 *
 * @param {import('@playwright/test').Page} page The page.
 * @param {string} cell The data-testid of the card's cell.
 * @param {string} rowSelector The selector of the list rows.
 * @return {Promise<object>} The measured edges.
 */
async function measure(page, cell, rowSelector) {
	await page.getByTestId(cell).locator(rowSelector).first().waitFor({ state: 'visible', timeout: 30_000 })
	return page.getByTestId(cell).evaluate((root, sel) => {
		const card = root.querySelector('.cn-widget-wrapper')
		const c = card.getBoundingClientRect()
		const inner = { l: Math.round(c.left + card.clientLeft), r: Math.round(c.left + card.clientLeft + card.clientWidth) }
		const edge = (el) => {
			if (!el) {
				return null
			}
			const r = el.getBoundingClientRect()
			return { l: Math.round(r.left), r: Math.round(r.right) }
		}
		const bordered = (el) => {
			const s = getComputedStyle(el)
			return parseFloat(s.borderTopWidth) > 0 || parseFloat(s.borderBottomWidth) > 0
		}
		return {
			inner,
			header: edge(card.querySelector('.cn-widget-wrapper__header')),
			footer: edge(card.querySelector('.cn-widget-wrapper__link-footer')),
			rows: [...root.querySelectorAll(sel)].map(edge),
			lines: [...root.querySelectorAll('.cn-widget-wrapper__content *')]
				.filter((el) => bordered(el) && el.offsetParent !== null && !el.closest('input, button, [role="checkbox"]'))
				.map((el) => ({ cls: String(el.className), ...edge(el) })),
		}
	}, rowSelector)
}

for (const [cell, rows] of [['wl-mail', '.cn-nc-widget-widget__item'], ['wl-tasks', '.cn-tasks-widget__row']]) {
	test(`${cell}: header, footer and row lines run border to border`, async ({ page }) => {
		const m = await measure(page, cell, rows)
		await page.getByTestId(cell).screenshot({ path: `test-results/widget-lines-${cell}.png` })
		expect(m.header).toEqual(m.inner)
		expect(m.footer).toEqual(m.inner)
		m.rows.forEach((r) => expect(r).toEqual(m.inner))
		// Every other line in the body spans the card too: no inset second line.
		m.lines.forEach((l) => expect({ cls: l.cls, l: l.l, r: l.r }).toEqual({ cls: l.cls, ...m.inner }))
	})
}
