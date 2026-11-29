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
})
