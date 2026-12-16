/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * batchedTaskCount: inbox counts asked in the same task share one request.
 *
 * @spec openspec/changes/task-inbox-counts-in-one-request/specs/cn-tasks-entity-source/spec.md#requirement-inbox-counts-asked-together-go-out-as-one-request
 */

import { batchedTaskCount } from '../../src/utils/batchedTaskCount.js'

/**
 * A fake inbox counts endpoint on `global.fetch`.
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

describe('batchedTaskCount', () => {
	it('sends counts asked together as ONE POST, without the page and with string values', async () => {
		const fetch = countsServer((body) => ({
			ok: true,
			json: async () => ({ results: body.counts.map((c, i) => ({ count: 10 + i })) }),
		}))
		const figures = await Promise.all([
			batchedTaskCount({ scope: 'assigned', sort: '-dueAt', isTerminal: 'false', limit: 1 }),
			batchedTaskCount({ scope: 'pooled', sort: '-dueAt', offset: 20 }),
			batchedTaskCount({ scope: 'all', sort: '-dueAt', overdue: true }),
		])
		expect(fetch).toHaveBeenCalledTimes(1)
		const [url, init] = fetch.mock.calls[0]
		expect(url).toMatch(/\/apps\/openregister\/api\/flow-tasks\/counts$/)
		expect(init.method).toBe('POST')
		expect(JSON.parse(init.body).counts).toEqual([
			{ scope: 'assigned', sort: '-dueAt', isTerminal: 'false' },
			{ scope: 'pooled', sort: '-dueAt' },
			{ scope: 'all', sort: '-dueAt', overdue: 'true' },
		])
		expect(figures).toEqual([10, 11, 12])
	})

	it('asks an identical count once and hands it to both callers', async () => {
		const fetch = countsServer((body) => ({
			ok: true,
			json: async () => ({ results: body.counts.map(() => ({ count: 7 })) }),
		}))
		const figures = await Promise.all([
			batchedTaskCount({ scope: 'pooled', limit: 1 }),
			batchedTaskCount({ scope: 'pooled', limit: 25 }),
		])
		expect(JSON.parse(fetch.mock.calls[0][1].body).counts).toHaveLength(1)
		expect(figures).toEqual([7, 7])
	})

	it('leaves a count that is alone to its caller, without a request', async () => {
		const fetch = countsServer(() => ({ ok: true, json: async () => ({ results: [] }) }))
		expect(await batchedTaskCount({ scope: 'pooled' })).toBeUndefined()
		expect(fetch).not.toHaveBeenCalled()
	})

	it('leaves an entry the endpoint could not count, and a whole failed batch, to the callers', async () => {
		countsServer(() => ({ ok: true, json: async () => ({ results: [{ count: 3 }, { count: null, error: 'dueAfter is not a valid instant' }] }) }))
		expect(await Promise.all([
			batchedTaskCount({ scope: 'all' }),
			batchedTaskCount({ scope: 'all', dueAfter: 'x' }),
		])).toEqual([3, undefined])

		countsServer(() => ({ ok: false, status: 404, json: async () => ({}) }))
		expect(await Promise.all([
			batchedTaskCount({ scope: 'all' }),
			batchedTaskCount({ scope: 'pooled' }),
		])).toEqual([undefined, undefined])

		global.fetch = jest.fn(async () => {
			throw new Error('offline')
		})
		expect(await Promise.all([
			batchedTaskCount({ scope: 'all' }),
			batchedTaskCount({ scope: 'pooled' }),
		])).toEqual([undefined, undefined])
	})

	it('answers undefined for no query at all', async () => {
		expect(await batchedTaskCount(null)).toBeUndefined()
		expect(await batchedTaskCount(['scope'])).toBeUndefined()
	})
})
