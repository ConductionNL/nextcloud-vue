/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * sharedListTotals: a tab bar's list counts join the page's shared count batch.
 *
 * @spec openspec/changes/archive/2026-12-05-list-counts-in-one-request/specs/index-page/spec.md#requirement-list-counts-go-out-as-one-request
 */

import { batchedListCount, sharedListTotals } from '../../src/utils/batchedListCount.js'

/**
 * A fake batch count endpoint on `global.fetch`.
 *
 * @param {Function} answer Builds the response for the parsed request body.
 * @return {jest.Mock} The fetch mock.
 */
function countsServer(answer) {
	global.fetch = jest.fn(async (url, init) => answer(JSON.parse(init.body), url))
	return global.fetch
}

afterEach(() => {
	delete global.fetch
})

describe('sharedListTotals', () => {
	it('answers [] for no lists without a request', async () => {
		const fetch = countsServer(() => ({ ok: true, json: async () => ({ results: [] }) }))
		await expect(sharedListTotals([], {})).resolves.toEqual([])
		expect(fetch).not.toHaveBeenCalled()
	})

	it('joins the counts other widgets ask in the same task: one POST for all', async () => {
		const fetch = countsServer((body) => ({
			ok: true,
			json: async () => ({ results: body.counts.map((c, i) => ({ ...c, count: 10 + i })) }),
		}))
		const [stat, tabs] = await Promise.all([
			batchedListCount('dossiq', 'case', { status: 'open' }),
			sharedListTotals([
				{ register: 'dossiq', schema: 'email', filter: { caseId: '@object.id' } },
				{ register: 'dossiq', schema: 'note', filter: { caseId: 'c-1' } },
			], { object: { id: 'c-1' } }),
		])
		expect(fetch).toHaveBeenCalledTimes(1)
		expect(JSON.parse(fetch.mock.calls[0][1].body).counts).toHaveLength(3)
		expect(stat).toBe(10)
		expect(tabs).toEqual([11, 12])
	})

	it('answers null for a count the batch withholds', async () => {
		countsServer((body) => ({
			ok: true,
			json: async () => ({ results: body.counts.map((c, i) => ({ ...c, count: i === 0 ? null : 4 })) }),
		}))
		await expect(sharedListTotals([
			{ register: 'dossiq', schema: 'email', filter: {} },
			{ register: 'dossiq', schema: 'note', filter: {} },
		], {})).resolves.toEqual([null, 4])
	})

	it('counts unbatchable lists together as before, in one batch request', async () => {
		const fetch = countsServer((body) => ({
			ok: true,
			json: async () => ({ results: body.counts.map(() => ({ count: 2 })) }),
		}))
		const totals = await sharedListTotals([
			{ register: 'dossiq', schema: 'email', filter: { a: { b: { c: 1 } } } },
			{ register: 'dossiq', schema: 'note', filter: {} },
		], {})
		expect(totals).toEqual([2, 2])
		expect(fetch).toHaveBeenCalledTimes(1)
		expect(fetch.mock.calls[0][0]).toMatch(/\/api\/objects\/counts$/)
	})
})
