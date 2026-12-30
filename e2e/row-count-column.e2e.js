// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// A list column counts related objects per row (screens-relation-pages task 5),
// in a browser: one batch count request for the visible rows, each row filled
// into the filter, each row its own count, "None" for 0.
//
// @spec openspec/changes/screens-relation-pages/specs/relation-pages/spec.md#requirement-a-list-column-can-count-related-objects-per-row

import { expect, test } from '@playwright/test'

const TOTALS = { o1: 3, o2: 0, o3: 12 }

test('each row shows its own count of open cases, "None" for none, from one request', async ({ page }) => {
	const asked = []
	await page.route('**/apps/openregister/api/objects/counts', (route) => {
		const { counts } = route.request().postDataJSON()
		asked.push(counts)
		return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ results: counts.map((c) => ({ count: TOTALS[c.filter.requester] })) }) })
	})
	await page.goto('/?l6=row-count-column')

	const row = (name) => page.locator('tbody tr').filter({ hasText: name })
	await expect(row('Bakkerij De Korf').getByTestId('cn-row-count')).toHaveText('3')
	await expect(row('Garage Molenzicht').getByTestId('cn-row-count')).toHaveText('None')
	await expect(row('Kapsalon Knip').getByTestId('cn-row-count')).toHaveText('12')
	await expect(page.locator('thead th').filter({ hasText: 'Lopende zaken' })).toHaveCount(1)

	expect(asked).toHaveLength(1)
	expect(asked[0].map((c) => c.filter.requester)).toEqual(['o1', 'o2', 'o3'])
	expect(asked[0].every((c) => c.register === 'zaken' && c.schema === 'case')).toBe(true)
	expect(JSON.stringify(asked[0][0].filter)).toContain('closed')
})
