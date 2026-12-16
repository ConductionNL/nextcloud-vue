/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A count already out in a counts batch is not asked again: a later count of
 * the same list and filter takes the answer of the request already out, and
 * nothing is kept once that request settled (dossiq Cases: the Queue menu
 * badge asked a count the index page's tabs had out in their batch).
 *
 * @spec openspec/changes/archive/2026-12-05-list-counts-in-one-request/specs/index-page/spec.md#requirement-list-counts-go-out-as-one-request
 */

import { batchedListCount } from '../../src/utils/batchedListCount.js'
import { countAnswers, countInFlight, countKey, settledFigure, trackCounts } from '../../src/utils/countsInFlight.js'
import { countFilterParams, fetchListTotals } from '../../src/utils/fetchFilterCounts.js'

/**
 * A promise with its resolve handle.
 *
 * @return {{promise: Promise, resolve: function(*): void}}
 */
function deferred() {
	const { answers, settle } = countAnswers()
	return { promise: answers, resolve: settle }
}

describe('countsInFlight', () => {
	const realFetch = global.fetch

	afterEach(() => {
		global.fetch = realFetch
	})

	it('keys a count by list and filter, whatever order the filter was written in', () => {
		const a = countKey('dossiq', 'case', { assignee: 'IS NULL', isDraft: 'false', deadline: { lt: '2026-12-05', gte: '2026-12-01' } })
		const b = countKey('dossiq', 'case', { deadline: { gte: '2026-12-01', lt: '2026-12-05' }, isDraft: 'false', assignee: 'IS NULL' })
		expect(a).toBe(b)
		expect(countKey('dossiq', 'task', { isDraft: 'false' })).not.toBe(countKey('dossiq', 'case', { isDraft: 'false' }))
	})

	it('hands a waiting caller the answer, and forgets the count once the request settled', async () => {
		const answers = deferred()
		trackCounts(['k1', 'k2', 'k3'], answers.promise, settledFigure)
		const one = countInFlight('k1')
		const two = countInFlight('k2')
		const three = countInFlight('k3')
		answers.resolve([4, null, undefined])
		await expect(one).resolves.toBe(4)
		await expect(two).rejects.toThrow('count withheld')
		await expect(three).resolves.toBeUndefined()
		expect(countInFlight('k1')).toBeUndefined()
	})

	it('a failed request leaves its waiting callers to read the count themselves', async () => {
		const answers = deferred()
		const failed = answers.promise.then(() => Promise.reject(new Error('down')))
		trackCounts(['f1'], failed, settledFigure)
		const waiting = countInFlight('f1')
		answers.resolve()
		await expect(waiting).resolves.toBeUndefined()
	})

	it('a count asked while the tabs batch is out takes its answer: no second request', async () => {
		const response = deferred()
		global.fetch = jest.fn(() => response.promise)
		const filter = { assignee: 'IS NULL', isTemplate: false, isDraft: false }
		const tabs = fetchListTotals([
			{ register: 'dossiq', schema: 'case', filter: { isDraft: false } },
			{ register: 'dossiq', schema: 'case', filter },
		])
		await Promise.resolve()
		expect(global.fetch).toHaveBeenCalledTimes(1)

		// The badge's filter, written in another order.
		const badge = batchedListCount('dossiq', 'case', { isDraft: false, isTemplate: false, assignee: 'IS NULL' })
		expect(countInFlight(countKey('dossiq', 'case', countFilterParams(filter)))).toBeDefined()

		response.resolve({ ok: true, json: () => Promise.resolve({ results: [{ count: 9 }, { count: 2 }] }) })
		await expect(tabs).resolves.toEqual([9, 2])
		await expect(badge).resolves.toBe(2)
		expect(global.fetch).toHaveBeenCalledTimes(1)
	})
})
