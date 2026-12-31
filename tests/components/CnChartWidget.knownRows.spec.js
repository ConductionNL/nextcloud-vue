/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnChartWidget.readAggregateRefsBatched: a row an options read already
 * fetched whole answers a slice label without an `_ids` read of its own.
 *
 * @spec openspec/specs/object-store/spec.md#requirement-a-label-lookup-reuses-a-whole-row-read-in-flight
 */

import CnChartWidget from '../../src/components/CnChartWidget/CnChartWidget.vue'

const read = (store, keys) => CnChartWidget.methods.readAggregateRefsBatched.call({}, store, 'zaken/statusType', keys)

/**
 * A store-shaped fake.
 *
 * @param {object} [overrides] Method overrides.
 * @return {object} The fake store.
 */
function makeStore(overrides = {}) {
	return {
		objects: {},
		fetchCollectionForOptions: jest.fn(async (type, params) => params._ids.split(',').map((id) => ({ id, name: `batch ${id}` }))),
		...overrides,
	}
}

describe('CnChartWidget readAggregateRefsBatched', () => {
	it('still reads two unknown ids with one _ids request', async () => {
		const store = makeStore()
		const rows = await read(store, ['a', 'b', ''])
		expect(store.fetchCollectionForOptions).toHaveBeenCalledTimes(1)
		expect(store.fetchCollectionForOptions).toHaveBeenCalledWith('zaken/statusType', { _ids: 'a,b', _limit: 2 })
		expect(rows.get('b').name).toBe('batch b')
	})

	it('sends no request for ids an options read already fetched whole', async () => {
		const known = { a: { id: 'a', name: 'Open' }, b: { id: 'b', name: 'Closed' } }
		const store = makeStore({ knownRow: jest.fn((id) => known[id] || null) })
		const rows = await read(store, ['a', 'b'])
		expect(store.fetchCollectionForOptions).not.toHaveBeenCalled()
		expect(rows.get('a').name).toBe('Open')
		expect(rows.get('b').name).toBe('Closed')
	})

	it('waits for a running options read before it asks the server', async () => {
		const known = {}
		const store = makeStore({
			knownRow: jest.fn((id) => known[id] || null),
			knownRowsSettled: jest.fn(async () => {
				known.a = { id: 'a', name: 'Open' }
				known.b = { id: 'b', name: 'Closed' }
				return true
			}),
		})
		const rows = await read(store, ['a', 'b'])
		expect(store.knownRowsSettled).toHaveBeenCalledTimes(1)
		expect(store.fetchCollectionForOptions).not.toHaveBeenCalled()
		expect(rows.get('b').name).toBe('Closed')
	})
})
