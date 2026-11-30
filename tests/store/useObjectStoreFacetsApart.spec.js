/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A list read that asks for facets sends its rows and its facets as two reads
 * at once: OpenRegister spends most of a faceted list read counting facets, so
 * the rows (and the table) no longer wait for them.
 */

import { createPinia, setActivePinia } from 'pinia'
import { createObjectStore } from '../../src/store/useObjectStore.js'

const ROWS = [{ id: 'a1', title: 'First' }, { id: 'a2', title: 'Second' }]
const FACETS = { status: { type: 'terms', buckets: [{ key: 'open', results: 2, label: 'Open' }] } }

/**
 * A fetch answer: rows for a read without `_facets`, the facets (and one row) for one with.
 *
 * @param {object} [options] `facetsOk: false` fails the facet read; `facetsGate` holds it until resolved.
 * @return {jest.Mock}
 */
function fakeFetch(options = {}) {
	return jest.fn((url) => {
		const asksFacets = String(url).includes('_facets=')
		if (asksFacets) {
			const answer = () => (options.facetsOk === false
				? { ok: false, status: 500, json: () => Promise.resolve({}), body: null }
				: { ok: true, json: () => Promise.resolve({ results: ROWS.slice(0, 1), total: 2, page: 1, pages: 2, facets: FACETS }) })
			return options.facetsGate ? options.facetsGate.then(answer) : Promise.resolve(answer())
		}
		return Promise.resolve({ ok: true, json: () => Promise.resolve({ results: ROWS, total: 2, page: 1, pages: 1 }) })
	})
}

describe('useObjectStore: rows and facets read apart', () => {
	let store

	beforeEach(() => {
		setActivePinia(createPinia())
		store = createObjectStore('facets-apart-store')()
		store.registerObjectType('case', 'case', 'dossiq')
	})

	afterEach(() => {
		delete global.fetch
	})

	it('sends the rows without _facets and the facets as a one-row read', async () => {
		global.fetch = fakeFetch()

		await store.fetchCollection('case', { _limit: 20, _page: 1, status: 'open', _facets: 'extend' })

		const urls = global.fetch.mock.calls.map(([url]) => decodeURIComponent(String(url)))
		expect(urls).toHaveLength(2)
		const rows = urls.find((url) => !url.includes('_facets='))
		const facets = urls.find((url) => url.includes('_facets=extend'))
		expect(rows).toContain('_limit=20')
		expect(rows).toContain('status=open')
		expect(facets).toContain('_limit=1')
		expect(facets).toContain('status=open')
	})

	it('stores the rows and pagination from the row read and the facets from the facet read', async () => {
		global.fetch = fakeFetch()

		const results = await store.fetchCollection('case', { _limit: 20, _facets: 'extend' })

		expect(results).toEqual(ROWS)
		expect(store.collections.case).toEqual(ROWS)
		expect(store.pagination.case.total).toBe(2)
		expect(store.pagination.case.pages).toBe(1)
		expect(store.facets.case.status.values).toEqual([{ value: 'open', count: 2, label: 'Open' }])
	})

	it('shows the rows before the facets are in', async () => {
		let release
		const facetsGate = new Promise((resolve) => {
			release = resolve
		})
		global.fetch = fakeFetch({ facetsGate })

		const pending = store.fetchCollection('case', { _limit: 20, _facets: 'extend' })
		for (let i = 0; i < 10; i++) {
			await Promise.resolve()
		}

		expect(store.collections.case).toEqual(ROWS)
		expect(store.loading.case).toBe(false)
		expect(store.facets.case).toEqual({})

		release()
		await pending
		expect(store.facets.case.status).toBeDefined()
	})

	it('keeps the rows when the facet read fails', async () => {
		global.fetch = fakeFetch({ facetsOk: false })

		const results = await store.fetchCollection('case', { _limit: 20, _facets: 'extend' })

		expect(results).toEqual(ROWS)
		expect(store.errors.case).toBeNull()
		expect(store.facets.case).toEqual({})
	})

	it('drops the facets of a query a newer one replaced', async () => {
		let release
		const facetsGate = new Promise((resolve) => {
			release = resolve
		})
		global.fetch = fakeFetch({ facetsGate })
		const older = store.fetchCollection('case', { _limit: 20, status: 'open', _facets: 'extend' })
		for (let i = 0; i < 10; i++) {
			await Promise.resolve()
		}

		global.fetch = fakeFetch()
		await store.fetchCollection('case', { _limit: 20, status: 'closed' })
		release()
		await older

		expect(store.facets.case).toEqual({})
	})

	it('reads only the rows for a next page of the same query', async () => {
		global.fetch = fakeFetch()
		await store.fetchCollection('case', { _limit: 1, _page: 1, _facets: 'extend' })
		global.fetch = jest.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve({ results: ROWS.slice(1), total: 2, page: 2, pages: 2 }) }))
		store.pagination = { ...store.pagination, case: { ...store.pagination.case, page: 1 } }

		await store.fetchCollection('case', { _limit: 1, _page: 2, _facets: 'extend' }, { append: true })

		expect(global.fetch).toHaveBeenCalledTimes(1)
		expect(decodeURIComponent(String(global.fetch.mock.calls[0][0]))).not.toContain('_facets=')
		expect(store.facets.case.status).toBeDefined()
	})

	it('reads once when no facets are asked for', async () => {
		global.fetch = fakeFetch()

		await store.fetchCollection('case', { _limit: 20 })

		expect(global.fetch).toHaveBeenCalledTimes(1)
		expect(decodeURIComponent(String(global.fetch.mock.calls[0][0]))).not.toContain('_facets=')
	})
})
