/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * batchedRefReads: misses asked in the same tick share one `_ids` read per
 * store and type; one id keeps fetchObject; ids the read leaves out and a
 * failed read fall back to fetchObject.
 *
 * @spec openspec/changes/fk-resolve-batched-per-tick/specs/fk-resolve-batched-per-tick/spec.md#requirement-reference-cells-that-miss-the-cache-in-the-same-tick-share-one-read-per-schema
 */

import { readRefBatched } from '../../src/utils/batchedRefReads.js'

/**
 * A store-shaped fake.
 *
 * @param {object} [overrides] Method overrides.
 * @return {object} The fake store.
 */
function makeStore(overrides = {}) {
	return {
		objects: {},
		fetchObject: jest.fn(async (type, id) => ({ id, title: `one ${id}` })),
		fetchCollectionForOptions: jest.fn(async (type, params) => params._ids.split(',').map((id) => ({ id, title: `batch ${id}` }))),
		...overrides,
	}
}

describe('readRefBatched', () => {
	it('reads 20 distinct ids of one type with ONE _ids request', async () => {
		const store = makeStore()
		const ids = Array.from({ length: 20 }, (_, i) => `c${i}`)
		const rows = await Promise.all(ids.map((id) => readRefBatched(store, 'lms/course', id)))
		expect(store.fetchCollectionForOptions).toHaveBeenCalledTimes(1)
		expect(store.fetchCollectionForOptions).toHaveBeenCalledWith('lms/course', { _ids: ids.join(','), _limit: 20 })
		expect(store.fetchObject).not.toHaveBeenCalled()
		expect(rows.map((r) => r.title)).toEqual(ids.map((id) => `batch ${id}`))
	})

	it('writes the rows into the store object cache', async () => {
		const store = makeStore({ objects: { 'lms/course': { old: { id: 'old' } } } })
		await Promise.all(['a', 'b'].map((id) => readRefBatched(store, 'lms/course', id)))
		expect(Object.keys(store.objects['lms/course']).sort()).toEqual(['a', 'b', 'old'])
		expect(store.objects['lms/course'].a.title).toBe('batch a')
	})

	it('keeps one request per type when two types are asked together', async () => {
		const store = makeStore()
		await Promise.all([
			readRefBatched(store, 'lms/course', 'a'),
			readRefBatched(store, 'lms/cohort', 'x'),
			readRefBatched(store, 'lms/course', 'b'),
			readRefBatched(store, 'lms/cohort', 'y'),
		])
		expect(store.fetchCollectionForOptions).toHaveBeenCalledTimes(2)
		expect(store.fetchCollectionForOptions.mock.calls.map((c) => [c[0], c[1]._ids]).sort()).toEqual([
			['lms/cohort', 'x,y'],
			['lms/course', 'a,b'],
		])
	})

	it('reads a single id with fetchObject, and the same id asked twice once', async () => {
		const store = makeStore()
		const [one, two] = await Promise.all([
			readRefBatched(store, 'lms/course', 'a'),
			readRefBatched(store, 'lms/course', 'a'),
		])
		expect(store.fetchCollectionForOptions).not.toHaveBeenCalled()
		expect(store.fetchObject).toHaveBeenCalledTimes(1)
		expect(store.fetchObject).toHaveBeenCalledWith('lms/course', 'a')
		expect(one.title).toBe('one a')
		expect(two.title).toBe('one a')
	})

	it('reads an id the shared read leaves out with its own fetchObject', async () => {
		const store = makeStore({
			fetchCollectionForOptions: jest.fn(async () => [{ id: 'a', title: 'batch a' }]),
		})
		const [a, b] = await Promise.all(['a', 'b'].map((id) => readRefBatched(store, 'lms/course', id)))
		expect(a.title).toBe('batch a')
		expect(store.fetchObject).toHaveBeenCalledTimes(1)
		expect(store.fetchObject).toHaveBeenCalledWith('lms/course', 'b')
		expect(b.title).toBe('one b')
	})

	it('falls back to fetchObject for every id when the shared read fails', async () => {
		const store = makeStore({
			fetchCollectionForOptions: jest.fn(async () => {
				throw new Error('boom')
			}),
		})
		const rows = await Promise.all(['a', 'b'].map((id) => readRefBatched(store, 'lms/course', id)))
		expect(store.fetchObject).toHaveBeenCalledTimes(2)
		expect(rows.map((r) => r.title)).toEqual(['one a', 'one b'])
	})

	it('resolves null, never rejects, when every read fails', async () => {
		const store = makeStore({
			fetchCollectionForOptions: jest.fn(async () => {
				throw new Error('boom')
			}),
			fetchObject: jest.fn(async () => {
				throw new Error('boom')
			}),
		})
		const rows = await Promise.all(['a', 'b'].map((id) => readRefBatched(store, 'lms/course', id)))
		expect(rows).toEqual([null, null])
	})

	it('matches rows by uuid or @self.id as well as id', async () => {
		const store = makeStore({
			fetchCollectionForOptions: jest.fn(async () => [{ uuid: 'a', title: 'A' }, { '@self': { id: 'b' }, title: 'B' }]),
		})
		const rows = await Promise.all(['a', 'b'].map((id) => readRefBatched(store, 'lms/course', id)))
		expect(rows.map((r) => r.title)).toEqual(['A', 'B'])
		expect(store.fetchObject).not.toHaveBeenCalled()
	})

	it('uses fetchObject per id on a store without fetchCollectionForOptions', async () => {
		const store = makeStore({ fetchCollectionForOptions: undefined })
		await Promise.all(['a', 'b'].map((id) => readRefBatched(store, 'lms/course', id)))
		expect(store.fetchObject).toHaveBeenCalledTimes(2)
	})

	it('answers an id cached before the batch is sent from the cache', async () => {
		const store = makeStore()
		const read = readRefBatched(store, 'lms/course', 'a')
		store.objects = { 'lms/course': { a: { id: 'a', title: 'cached a' } } }
		expect((await read).title).toBe('cached a')
		expect(store.fetchObject).not.toHaveBeenCalled()
		expect(store.fetchCollectionForOptions).not.toHaveBeenCalled()
	})

	it('starts a new batch in the next tick', async () => {
		const store = makeStore()
		await Promise.all(['a', 'b'].map((id) => readRefBatched(store, 'lms/course', id)))
		await Promise.all(['c', 'd'].map((id) => readRefBatched(store, 'lms/course', id)))
		expect(store.fetchCollectionForOptions).toHaveBeenCalledTimes(2)
	})

	it('resolves null for a missing store, type or id', async () => {
		expect(await readRefBatched(null, 'lms/course', 'a')).toBeNull()
		expect(await readRefBatched(makeStore(), '', 'a')).toBeNull()
		expect(await readRefBatched(makeStore(), 'lms/course', '')).toBeNull()
	})
	it('answers an id an options read already fetched whole without a request', async () => {
		const known = { a: { id: 'a', title: 'known a' }, b: { id: 'b', title: 'known b' } }
		const store = makeStore({ knownRow: jest.fn((id) => known[id] || null) })
		const [a, b] = await Promise.all(['a', 'b'].map((id) => readRefBatched(store, 'lms/course', id)))
		expect(store.fetchCollectionForOptions).not.toHaveBeenCalled()
		expect(store.fetchObject).not.toHaveBeenCalled()
		expect([a.title, b.title]).toEqual(['known a', 'known b'])
		expect(store.objects['lms/course'].a.title).toBe('known a')
	})

	it('waits for a running options read, then answers from the rows it brought', async () => {
		const known = {}
		const store = makeStore({
			knownRow: jest.fn((id) => known[id] || null),
			knownRowsSettled: jest.fn(async () => {
				known.a = { id: 'a', title: 'known a' }
				return true
			}),
		})
		const [a, b] = await Promise.all(['a', 'b'].map((id) => readRefBatched(store, 'lms/course', id)))
		expect(store.knownRowsSettled).toHaveBeenCalledTimes(1)
		expect(store.fetchCollectionForOptions).not.toHaveBeenCalled()
		expect(store.fetchObject).toHaveBeenCalledTimes(1)
		expect(store.fetchObject).toHaveBeenCalledWith('lms/course', 'b')
		expect([a.title, b.title]).toEqual(['known a', 'one b'])
	})
})
