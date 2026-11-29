/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The store remembers the whole rows an options read fetched, by object id,
 * for a short while; rows cut down by `_fields` are not remembered, and any
 * write through the store forgets them.
 *
 * @spec openspec/changes/ref-labels-read-known-rows/specs/store/spec.md#requirement-a-reference-lookup-reads-rows-the-store-already-fetched
 */
import { createPinia, setActivePinia } from 'pinia'
import { createObjectStore } from '../../src/store/useObjectStore.js'

const ok = (body) => ({ ok: true, status: 200, json: async () => body })
const rows = [{ id: 's1', name: 'Open', colour: 'blue' }, { '@self': { id: 's2' }, name: 'Closed' }]

/**
 * A store with a `statusType` type registered.
 *
 * @return {object} The store.
 */
function store() {
	const s = createObjectStore('known-rows')()
	s.registerObjectType('statusType', '43', '27')
	return s
}

describe('useObjectStore: rows an options read fetched', () => {
	beforeEach(() => {
		setActivePinia(createPinia())
		global.fetch = jest.fn()
	})

	afterEach(() => {
		jest.useRealTimers()
		delete global.fetch
	})

	it('remembers whole rows by id', async () => {
		global.fetch.mockResolvedValue(ok({ results: rows }))
		const s = store()
		await s.fetchCollectionForOptions('statusType', { _limit: 500 })
		expect(s.knownRow('s1')).toEqual(rows[0])
		expect(s.knownRow('s2')).toEqual(rows[1])
		expect(s.knownRow('nope')).toBeNull()
	})

	it('answers another store of the same pinia', async () => {
		global.fetch.mockResolvedValue(ok({ results: rows }))
		await store().fetchCollectionForOptions('statusType', { _limit: 500 })
		expect(createObjectStore('library-store')().knownRow('s1')).toEqual(rows[0])
		setActivePinia(createPinia())
		expect(createObjectStore('library-store')().knownRow('s1')).toBeNull()
	})

	it('does not remember rows cut down by _fields', async () => {
		global.fetch.mockResolvedValue(ok({ results: rows }))
		const s = store()
		await s.fetchCollectionForOptions('statusType', { _ids: 's1', _fields: 'colour' })
		expect(s.knownRow('s1')).toBeNull()
	})

	it('forgets them after a while and after a write', async () => {
		jest.useFakeTimers()
		global.fetch.mockResolvedValue(ok({ results: rows }))
		const s = store()
		await s.fetchCollectionForOptions('statusType', {})
		jest.setSystemTime(Date.now() + 121000)
		expect(s.knownRow('s1')).toBeNull()

		await s.fetchCollectionForOptions('statusType', {})
		expect(s.knownRow('s1')).not.toBeNull()
		global.fetch.mockResolvedValue(ok({}))
		await s.deleteObject('statusType', 's1')
		expect(s.knownRow('s2')).toBeNull()
	})

	it('says when the whole-row reads running now have settled', async () => {
		const answers = []
		global.fetch.mockImplementation((url) => new Promise((resolve) => {
			answers.push({ url: String(url), resolve })
		}))
		const answerFor = (part, body) => answers.find((a) => a.url.includes(part)).resolve(ok(body))
		const s = store()
		await expect(s.knownRowsSettled()).resolves.toBe(false)
		const read = s.fetchCollectionForOptions('statusType', { _limit: 500 })
		const cut = s.fetchCollectionForOptions('statusType', { _ids: 's1', _fields: 'colour' })
		let settled = null
		const waiting = s.knownRowsSettled().then((was) => {
			settled = was
		})
		await new Promise((resolve) => setTimeout(resolve, 0))
		expect(settled).toBeNull()
		answerFor('_limit=500', { results: rows })
		await read
		await waiting
		expect(settled).toBe(true)
		expect(s.knownRow('s1')).toEqual(rows[0])
		await expect(s.knownRowsSettled()).resolves.toBe(false)
		answerFor('_fields', { results: [] })
		await cut
	})

	it('stops waiting for a stalled read after two seconds', async () => {
		jest.useFakeTimers()
		global.fetch.mockImplementation(() => new Promise(() => {}))
		const s = store()
		s.fetchCollectionForOptions('statusType', { _limit: 500 })
		let settled = null
		const waiting = s.knownRowsSettled().then((was) => {
			settled = was
		})
		await Promise.resolve()
		jest.advanceTimersByTime(1999)
		await Promise.resolve()
		expect(settled).toBeNull()
		jest.advanceTimersByTime(1)
		await waiting
		expect(settled).toBe(true)
	})
})
