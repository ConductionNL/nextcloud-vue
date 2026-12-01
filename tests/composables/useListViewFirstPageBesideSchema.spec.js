// SPDX-License-Identifier: EUPL-1.2
// SPDX-FileCopyrightText: 2026 Conduction B.V.

/**
 * The mount's first page goes out beside the schema request when an earlier
 * visit recorded whether this register/schema asks for facets, so a warm load
 * does not wait a round trip for the schema. A hint the schema contradicts
 * reads the page again; without a hint the mount waits for the schema as
 * before (list-waits-for-its-schema). A `@myTeam` filter is never sent as the
 * literal token: the read waits for the team.
 *
 * @spec openspec/changes/list-waits-for-its-schema/specs/list-waits-for-its-schema/spec.md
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

	it('without a hint the mount waits for the schema, then records the hint', async () => {
		const schema = deferred()
		const store = makeStore(schema.promise)
		mountList(store)
		await flush()
		expect(store.fetchCollection).not.toHaveBeenCalled()
		schema.resolve(FACETABLE)
		await flush()
		expect(store.fetched).toEqual([{ params: expect.objectContaining({ _facets: 'extend' }), schemaIn: true }])
		expect(window.localStorage.getItem(HINT)).toBe('1')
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
