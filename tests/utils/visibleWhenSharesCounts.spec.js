/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A visibleWhen `source` condition that only counts shares the page's counts:
 * portaliq's Dashboard asked the pending access requests three times per load
 * (menu badge, KPI tile, 'Vandaag eerst' banner), the banner with its own
 * `?state=pending&_limit=1` read.
 */
import { batchedListCount } from '../../src/utils/batchedListCount.js'
import { namesConditionSubject, readVisibleWhenValue } from '../../src/utils/visibleWhen.js'

const COUNTS = '/apps/openregister/api/objects/counts'

function mockFetch() {
	const pending = []
	global.fetch = jest.fn((url, init) => new Promise((resolve) => {
		pending.push({ url: String(url), init, resolve })
	}))
	const answer = (match, body) => {
		const index = pending.findIndex((p) => p.url.includes(match))
		const [call] = pending.splice(index, 1)
		call.resolve({ ok: true, status: 200, json: () => Promise.resolve(typeof body === 'function' ? body(call) : body) })
	}
	return { answer, pending }
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0))

const pendingRequests = { register: 'portaliq', schema: 'portalAccessRequest', filter: { state: 'pending' } }

describe('a condition that only counts shares the page\'s counts', () => {
	afterEach(() => {
		delete global.fetch
	})

	it('goes out in the same counts batch as a tile counting the same list', async () => {
		const { answer } = mockFetch()
		const condition = readVisibleWhenValue({ source: pendingRequests, op: 'gt', value: 0 }, {})
		const tile = batchedListCount('portaliq', 'portalAccessRequest', { state: 'pending' })
		const other = batchedListCount('portaliq', 'portalSubmission', {})
		await tick()
		expect(global.fetch).toHaveBeenCalledTimes(1)
		expect(global.fetch.mock.calls[0][0]).toContain(COUNTS)
		const body = JSON.parse(global.fetch.mock.calls[0][1].body)
		expect(body.counts).toHaveLength(2)
		answer(COUNTS, { results: [{ count: 3 }, { count: 9 }] })
		expect(await condition).toBe(3)
		expect(await tile).toBe(3)
		expect(await other).toBe(9)
	})

	it('alone, reads its list as before, and a count asked meanwhile takes that total', async () => {
		const { answer } = mockFetch()
		const condition = readVisibleWhenValue({ source: pendingRequests, op: 'gt', value: 0 }, {})
		await tick()
		await tick()
		expect(global.fetch).toHaveBeenCalledTimes(1)
		expect(global.fetch.mock.calls[0][0]).toContain('/apps/openregister/api/objects/portaliq/portalAccessRequest?state=pending&_limit=1')
		const tile = batchedListCount('portaliq', 'portalAccessRequest', { state: 'pending' })
		answer('portalAccessRequest', { total: 4, results: [{ id: 'r1' }] })
		expect(await condition).toBe(4)
		expect(await tile).toBe(4)
		expect(global.fetch).toHaveBeenCalledTimes(1)
	})

	it('a condition whose row is wanted reads the row, and a count asked meanwhile takes its total', async () => {
		const { answer } = mockFetch()
		const sink = {}
		const condition = readVisibleWhenValue({ source: pendingRequests, op: 'gt', value: 0 }, {}, sink)
		await Promise.resolve()
		expect(global.fetch).toHaveBeenCalledTimes(1)
		const tile = batchedListCount('portaliq', 'portalAccessRequest', { state: 'pending' })
		answer('portalAccessRequest', { total: 2, results: [{ id: 'r1', displayName: 'Anna' }] })
		expect(await condition).toBe(2)
		expect(sink.row).toEqual({ id: 'r1', displayName: 'Anna' })
		expect(await tile).toBe(2)
		expect(global.fetch).toHaveBeenCalledTimes(1)
	})

	it('a filter testing for no value keeps its own read (the list drops a null, the batch would count it)', async () => {
		const { answer, pending } = mockFetch()
		const condition = readVisibleWhenValue({ source: { ...pendingRequests, filter: { state: 'pending', assignee: null } }, op: 'gt', value: 0 }, {})
		const tile = batchedListCount('portaliq', 'portalSubmission', {})
		await tick()
		expect(pending.map((p) => p.url).some((url) => url.includes('portalAccessRequest?state=pending&_limit=1'))).toBe(true)
		answer('portalAccessRequest', { total: 1, results: [] })
		expect(await condition).toBe(1)
		// Alone in its batch, the tile reads its count its own way.
		expect(await tile).toBeUndefined()
		expect(global.fetch).toHaveBeenCalledTimes(1)
	})

	it('a condition reading a field of the row keeps its own read', async () => {
		const { answer } = mockFetch()
		const condition = readVisibleWhenValue({ source: pendingRequests, field: 'state', op: 'eq', value: 'pending' }, {})
		await Promise.resolve()
		expect(global.fetch).toHaveBeenCalledTimes(1)
		expect(global.fetch.mock.calls[0][0]).toContain('portalAccessRequest?state=pending&_limit=1')
		answer('portalAccessRequest', { total: 1, results: [{ state: 'pending' }] })
		expect(await condition).toBe('pending')
	})
})

describe('namesConditionSubject', () => {
	it('is true only when a text or action names the subject', () => {
		expect(namesConditionSubject({ content: { title: 'Een toegangsverzoek wacht', visibleWhen: { source: pendingRequests } } })).toBe(false)
		expect(namesConditionSubject({ content: { title: '{subject.displayName} wacht' } })).toBe(true)
		expect(namesConditionSubject({ content: { actions: [{ route: { name: 'Request', params: { id: '@subject.id' } } }] } })).toBe(true)
		expect(namesConditionSubject(null)).toBe(false)
	})
})
