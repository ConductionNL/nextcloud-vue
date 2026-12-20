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
	await page.route('**/apps/openregister/api/objects/tasks/nc-task**', (route) => route.fulfill({
		status: 200,
		contentType: 'application/json',
		body: JSON.stringify({
			total: 2,
			results: [
				{ id: 'n1', title: 'Offerte nalopen', description: '', status: 'needs-action', dueDate: '2026-09-01T09:00:00Z' },
				{ id: 'n2', title: 'Release notes schrijven', description: 'Voor 1.2.0', status: 'in-process', dueDate: null },
			],
		}),
	}))
	await page.setViewportSize({ width: 1200, height: 600 })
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

// Mijn taken on Launchpad's Vandaag board is an object list with a row check.
// Launchpad clips every cell of an object-list table with an ellipsis; the
// check cell kept 12px of cell padding, squeezed its 44px button to 20px and
// drew a stray "…" beside the box. The check cell has no padding of its own.
test('wl-object-tasks: the row check keeps its 44px under a host ellipsis rule', async ({ page }) => {
	const cell = page.getByTestId('wl-object-tasks')
	await cell.locator('[data-testid="cn-row-check"]').first().waitFor({ state: 'visible', timeout: 30_000 })
	await page.evaluate(() => document.body.classList.add('launchpad-container'))
	await page.addStyleTag({ content: '.launchpad-container .cn-object-list-widget table.cn-data-table { table-layout: fixed; width: 100%; } .launchpad-container .cn-object-list-widget table.cn-data-table td { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }' })
	const m = await cell.locator('td.cn-table-col--check').first().evaluate((td) => ({
		padding: getComputedStyle(td).paddingInlineStart,
		button: Math.round(td.querySelector('button').getBoundingClientRect().width),
		overflows: td.scrollWidth > td.clientWidth,
	}))
	expect(m).toEqual({ padding: '0px', button: 44, overflows: false })
})
