/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * batchedListCount: counts asked in the same task share one batch request.
 *
 * @spec openspec/changes/stat-tile-counts-in-one-request/specs/stat-widget/spec.md#requirement-stat-tile-counts-that-load-together-go-out-as-one-request
 */

import { batchedListCount, isBatchableFilter } from '../../src/utils/batchedListCount.js'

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

describe('isBatchableFilter', () => {
	it('accepts scalars, null, lists and operator maps', () => {
		expect(isBatchableFilter({})).toBe(true)
		expect(isBatchableFilter({ assignee: 'admin', isDraft: false, n: 3, gone: null })).toBe(true)
		expect(isBatchableFilter({ status: ['open', 'hold'], deadline: { gte: '2026-11-29', lt: '2026-11-30' } })).toBe(true)
	})

	it('refuses an unresolved token and nested objects', () => {
		expect(isBatchableFilter({ assignee: '@me' })).toBe(false)
		expect(isBatchableFilter({ deadline: { gte: '@today' } })).toBe(false)
		expect(isBatchableFilter({ a: { b: { c: 1 } } })).toBe(false)
		expect(isBatchableFilter(null)).toBe(false)
		expect(isBatchableFilter([])).toBe(false)
	})
})

describe('batchedListCount', () => {
	it('sends counts asked together as ONE batch request, each in the list form', async () => {
		const fetch = countsServer((body) => ({
			ok: true,
			json: async () => ({ results: body.counts.map((c, i) => ({ ...c, count: 10 + i })) }),
		}))
		const figures = await Promise.all([
			batchedListCount('dossiq', 'case', { assignee: 'admin', isFinalStatus: false }),
			batchedListCount('dossiq', 'case', { assignee: 'admin', deadline: { gte: '2026-11-29' } }),
			batchedListCount('dossiq', 'case', { status: ['open', 'hold'] }),
		])
		expect(fetch).toHaveBeenCalledTimes(1)
		const [url, init] = fetch.mock.calls[0]
		expect(url).toMatch(/\/apps\/openregister\/api\/objects\/counts$/)
		expect(init.method).toBe('POST')
		expect(JSON.parse(init.body).counts).toEqual([
			{ register: 'dossiq', schema: 'case', filter: { assignee: 'admin', isFinalStatus: 'false' } },
			{ register: 'dossiq', schema: 'case', filter: { assignee: 'admin', deadline: { gte: '2026-11-29' } } },
			{ register: 'dossiq', schema: 'case', filter: { status: ['open', 'hold'] } },
		])
		expect(figures).toEqual([10, 11, 12])
	})

	it('asks an identical count once and hands it to both callers', async () => {
		const fetch = countsServer((body) => ({
			ok: true,
			json: async () => ({ results: body.counts.map(() => ({ count: 7 })) }),
		}))
		const figures = await Promise.all([
			batchedListCount('r', 's', { a: '1' }),
			batchedListCount('r', 's', { a: '1' }),
		])
		expect(JSON.parse(fetch.mock.calls[0][1].body).counts).toHaveLength(1)
		expect(figures).toEqual([7, 7])
	})

	it('leaves a count that is alone to its caller, without a request', async () => {
		const fetch = countsServer(() => ({ ok: true, json: async () => ({ results: [] }) }))
		await expect(batchedListCount('r', 's', { a: '1' })).resolves.toBeUndefined()
		expect(fetch).not.toHaveBeenCalled()
	})

	it('leaves every count to its caller when the batch fails or answers short', async () => {
		countsServer(() => ({ ok: false, status: 404, json: async () => ({}) }))
		await expect(Promise.all([batchedListCount('r', 's', { a: '1' }), batchedListCount('r', 's', { a: '2' })])).resolves.toEqual([undefined, undefined])

		countsServer(() => {
			throw new Error('network')
		})
		await expect(Promise.all([batchedListCount('r', 's', { a: '1' }), batchedListCount('r', 's', { a: '2' })])).resolves.toEqual([undefined, undefined])

		countsServer(() => ({ ok: true, json: async () => ({ results: [{ count: 1 }] }) }))
		await expect(Promise.all([batchedListCount('r', 's', { a: '1' }), batchedListCount('r', 's', { a: '2' })])).resolves.toEqual([undefined, undefined])
	})

	it('leaves a withheld count to its caller and keeps the others', async () => {
		countsServer(() => ({ ok: true, json: async () => ({ results: [{ count: null }, { count: 4 }] }) }))
		await expect(Promise.all([batchedListCount('r', 's', { a: '1' }), batchedListCount('r', 's', { a: '2' })])).resolves.toEqual([undefined, 4])
	})

	it('never batches a filter with an unresolved token or a missing register', async () => {
		const fetch = countsServer(() => ({ ok: true, json: async () => ({ results: [] }) }))
		await expect(batchedListCount('r', 's', { assignee: '@me' })).resolves.toBeUndefined()
		await expect(batchedListCount('', 's', {})).resolves.toBeUndefined()
		expect(fetch).not.toHaveBeenCalled()
	})
})
