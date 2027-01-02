// SPDX-License-Identifier: EUPL-1.2
// SPDX-FileCopyrightText: 2026 Conduction B.V.

/**
 * The mount's first page goes out beside the schema request, so no load waits
 * a round trip for the schema before asking for its rows. An earlier visit's
 * record of whether this register/schema asks for facets decides whether the
 * first page asks for them; without a record it does not. A guess the schema
 * contradicts reads the page again, with facets. A `@myTeam` filter is never
 * sent as the literal token: the read waits for the team.
 *
 * @spec openspec/specs/list-waits-for-its-schema/spec.md
 */

import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { useListView } from '../../src/composables/useListView.js'
import { peekMyTeam, registerMyTeamSource } from '../../src/utils/myTeam.js'

const flush = () => new Promise((resolve) => setTimeout(resolve))
const HINT = 'cn-list-facetable:reg/sch'

/**
 * @return {{promise: Promise, resolve: Function}} A promise the test settles by hand.
 */
function deferred() {
	let resolve
	const promise = new Promise((r) => {
		resolve = r
	})
	return { promise, resolve }
}

/**
 * @param {Promise} schemaArrives Settles with the schema.
 * @return {object} A fake store recording each fetch's params.
 */
function makeStore(schemaArrives) {
	const store = {
		collections: {},
		loading: {},
		pagination: {},
		facets: {},
		schemas: {},
		objectTypeRegistry: { t: { register: 'reg', schema: 'sch' } },
		fetched: [],
		fetchCollection: jest.fn(async (type, params) => {
			store.fetched.push({ params: { ...params }, schemaIn: Boolean(store.schemas.t) })
			return []
		}),
		fetchSchema: jest.fn(async () => {
			const schema = await schemaArrives
			store.schemas.t = schema
			return schema
		}),
	}
	return store
}

/**
 * @param {object} store The fake store.
 * @param {object} [options] Extra useListView options.
 * @return {object} The composable's API.
 */
function mountList(store, options = {}) {
	const Comp = defineComponent({
		setup() {
			return { list: useListView('t', { objectStore: store, ...options }) }
		},
		render() {
			return h('div')
		},
	})
	return mount(Comp).vm.list
}

const FACETABLE = { properties: { status: { facetable: true } } }
const PLAIN = { properties: { title: {} } }

describe('useListView first page beside the schema', () => {
	beforeEach(() => {
		window.localStorage.clear()
		registerMyTeamSource(null)
	})

	it('without a hint the first page goes out before the schema has arrived, without facets', async () => {
		const schema = deferred()
		const store = makeStore(schema.promise)
		mountList(store)
		await flush()
		expect(store.fetchSchema).toHaveBeenCalledTimes(1)
		expect(store.fetched).toEqual([{ params: expect.not.objectContaining({ _facets: 'extend' }), schemaIn: false }])
		schema.resolve(PLAIN)
		await flush()
		expect(store.fetchCollection).toHaveBeenCalledTimes(1)
		expect(window.localStorage.getItem(HINT)).toBe('0')
	})

	it('without a hint a facetable schema reads the page again with facets, and records the hint', async () => {
		const schema = deferred()
		const store = makeStore(schema.promise)
		mountList(store)
		await flush()
		expect(store.fetched).toEqual([{ params: expect.not.objectContaining({ _facets: 'extend' }), schemaIn: false }])
		schema.resolve(FACETABLE)
		await flush()
		expect(store.fetched[1]).toEqual({ params: expect.objectContaining({ _facets: 'extend' }), schemaIn: true })
		expect(window.localStorage.getItem(HINT)).toBe('1')
	})

	it('stays loading until both the schema and the first page are in', async () => {
		const schema = deferred()
		const page = deferred()
		const store = makeStore(schema.promise)
		store.fetchCollection = jest.fn(() => page.promise)
		const list = mountList(store)
		await flush()
		expect(store.fetchCollection).toHaveBeenCalledTimes(1)
		schema.resolve(PLAIN)
		await flush()
		expect(list.loading.value ?? list.loading).toBe(true)
		page.resolve([])
		await flush()
		expect(list.loading.value ?? list.loading).toBe(false)
	})

	it('with a facetable hint the first page goes out before the schema, with facets, once', async () => {
		window.localStorage.setItem(HINT, '1')
		const schema = deferred()
		const store = makeStore(schema.promise)
		mountList(store)
		await flush()
		expect(store.fetched).toEqual([{ params: expect.objectContaining({ _facets: 'extend' }), schemaIn: false }])
		schema.resolve(FACETABLE)
		await flush()
		expect(store.fetchCollection).toHaveBeenCalledTimes(1)
	})

	it('with a plain hint the first page goes out without facets, once', async () => {
		window.localStorage.setItem(HINT, '0')
		const schema = deferred()
		const store = makeStore(schema.promise)
		mountList(store)
		await flush()
		expect(store.fetched[0].params._facets).toBeUndefined()
		schema.resolve(PLAIN)
		await flush()
		expect(store.fetchCollection).toHaveBeenCalledTimes(1)
	})

	it('a hint the schema contradicts reads the page again and corrects the hint', async () => {
		window.localStorage.setItem(HINT, '0')
		const schema = deferred()
		const store = makeStore(schema.promise)
		mountList(store)
		await flush()
		schema.resolve(FACETABLE)
		await flush()
		expect(store.fetchCollection).toHaveBeenCalledTimes(2)
		expect(store.fetched[1].params._facets).toBe('extend')
		expect(window.localStorage.getItem(HINT)).toBe('1')
	})

	it('a schema already in the store needs no hint', async () => {
		window.localStorage.setItem(HINT, '0')
		const store = makeStore(Promise.resolve(FACETABLE))
		store.schemas.t = FACETABLE
		mountList(store)
		await flush()
		expect(store.fetched).toEqual([{ params: expect.objectContaining({ _facets: 'extend' }), schemaIn: true }])
	})

	it('a schema already in the store sends the first page without waiting for the schema to be read again', async () => {
		const schema = deferred()
		const store = makeStore(schema.promise)
		store.schemas.t = PLAIN
		mountList(store)
		await flush()
		expect(store.fetchSchema).toHaveBeenCalledTimes(1)
		expect(store.fetchCollection).toHaveBeenCalledTimes(1)
		schema.resolve(PLAIN)
		await flush()
		expect(store.fetchCollection).toHaveBeenCalledTimes(1)
	})

	it('a @myTeam filter waits for the team instead of sending the token', async () => {
		window.localStorage.setItem(HINT, '0')
		const team = deferred()
		registerMyTeamSource(() => team.promise)
		const store = makeStore(Promise.resolve(PLAIN))
		mountList(store, {
			fixedFilters: () => {
				const current = peekMyTeam()
				return { assignedGroup: current === null ? '@myTeam' : current }
			},
		})
		await flush()
		expect(store.fetchCollection).not.toHaveBeenCalled()
		team.resolve('team-a')
		await flush()
		expect(store.fetched.map((f) => f.params.assignedGroup)).toEqual(['team-a'])
	})
})
