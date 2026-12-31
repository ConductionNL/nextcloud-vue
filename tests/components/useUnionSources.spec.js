/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * An index over several schemas reads every source and shows their rows as one
 * list, sorted together, each with its type, narrowed by the type filter.
 *
 * @spec openspec/changes/multi-source-index-timeline/specs/index-sources/spec.md#requirement-an-index-page-can-list-the-union-of-several-schemas
 */
const { mount, flushPromises } = require('@vue/test-utils')
const { defineComponent, h, nextTick } = require('vue')
const { resolveRouteSources, tabSources, useUnionSources } = require('../../src/components/CnIndexPage/useUnionSources.js')
const { UNION_TYPE_KEY } = require('../../src/utils/unionSources.js')

const ROWS = {
	email: [{ id: 'e1', title: 'Invoice', received: '2026-10-02' }, { id: 'e2', title: 'Order', received: '2026-10-04' }],
	letter: [{ id: 'l1', title: 'Notice', received: '2026-10-03' }],
}

function mountUnion(props, read = (source) => Promise.resolve(ROWS[source.schema] || []), activeTab = () => null, routeParams = () => null) {
	let state
	const Host = defineComponent({
		setup() {
			state = useUnionSources(props, { read, activeTab, routeParams })
			return () => h('div')
		},
	})
	mount(Host)
	return () => state
}

describe('useUnionSources', () => {
	it('shows the rows of every source sorted together with their type', async () => {
		const state = mountUnion({ register: 'mail', sources: [{ schema: 'email', label: 'E-mail' }, { schema: 'letter' }], sortKey: 'received', sortOrder: 'desc' })
		await flushPromises()
		const rows = state().unionRowsShown.value
		expect(state().isUnionSource).toBe(true)
		expect(rows.map((row) => row.id)).toEqual(['e2', 'l1', 'e1'])
		expect(rows.map((row) => row[UNION_TYPE_KEY])).toEqual(['E-mail', 'letter', 'E-mail'])
		expect(state().unionTypes.value).toEqual([{ value: 'E-mail', label: 'E-mail' }, { value: 'letter', label: 'letter' }])
	})

	it('narrows the rows to the chosen type', async () => {
		const state = mountUnion({ register: 'mail', sources: [{ schema: 'email', label: 'E-mail' }, { schema: 'letter' }] })
		await flushPromises()
		state().unionType.value = 'letter'
		await nextTick()
		expect(state().unionRowsShown.value.map((row) => row.id)).toEqual(['l1'])
	})

	it('reads each source at its own register, else the page register', async () => {
		const read = jest.fn(() => Promise.resolve([]))
		mountUnion({ register: 'mail', sources: [{ schema: 'email' }, { register: 'post', schema: 'letter' }] }, read)
		await flushPromises()
		expect(read.mock.calls.map(([source, register]) => [source.register || register, source.schema])).toEqual([['mail', 'email'], ['post', 'letter']])
	})

	it('keeps the rows of the sources that answered when one fails', async () => {
		const read = (source) => (source.schema === 'letter' ? Promise.reject(new Error('down')) : Promise.resolve(ROWS.email))
		const state = mountUnion({ register: 'mail', sources: [{ schema: 'email' }, { schema: 'letter' }] }, read)
		await flushPromises()
		expect(state().unionRowsShown.value.map((row) => row.id)).toEqual(['e1', 'e2'])
		expect(state().unionFailed.value).toBe(true)
	})

	it('stays inactive without sources or when the parent passes objects', async () => {
		const read = jest.fn(() => Promise.resolve([]))
		expect(mountUnion({ sources: [] }, read)().isUnionSource).toBe(false)
		expect(mountUnion({ sources: [{ schema: 'email' }], objects: [{ id: 'x' }] }, read)().isUnionSource).toBe(false)
		await flushPromises()
		expect(read).not.toHaveBeenCalled()
	})

	it('lists the active tab\'s own source and follows a tab switch', async () => {
		const { ref } = require('vue')
		const active = ref(0)
		const quickFilters = [{ label: 'Mail', schema: 'email' }, { label: 'Post', register: 'post', schema: 'letter' }]
		const read = jest.fn((source) => Promise.resolve(ROWS[source.schema] || []))
		const state = mountUnion({ register: 'mail', quickFilters }, read, () => quickFilters[active.value])
		await flushPromises()
		expect(state().isUnionSource).toBe(true)
		expect(state().unionRowsShown.value.map((row) => row.id)).toEqual(['e1', 'e2'])
		active.value = 1
		await flushPromises()
		expect(state().unionRowsShown.value.map((row) => row.id)).toEqual(['l1'])
		expect(read.mock.calls[1][0]).toMatchObject({ register: 'post', schema: 'letter' })
	})
	it('is not active on a tab without its own source, so the page keeps its own list', async () => {
		const { ref } = require('vue')
		const active = ref(0)
		const quickFilters = [{ label: 'Mail', schema: 'email' }, { label: 'Open', filter: { status: 'open' } }]
		const read = jest.fn((source) => Promise.resolve(ROWS[source.schema] || []))
		const state = mountUnion({ register: 'mail', quickFilters }, read, () => quickFilters[active.value])
		await flushPromises()
		expect(state().unionActive.value).toBe(true)
		active.value = 1
		await flushPromises()
		expect(state().isUnionSource).toBe(true)
		expect(state().unionActive.value).toBe(false)
		expect(read).toHaveBeenCalledTimes(1)
	})
})

describe('tabSources', () => {
	it('reads a tab\'s sources, else its own schema, else nothing', () => {
		expect(tabSources({ sources: [{ schema: 'a' }, { label: 'no schema' }] })).toEqual([{ schema: 'a' }])
		expect(tabSources({ register: 'r', schema: 'b', typeLabel: 'B' })).toEqual([{ register: 'r', schema: 'b', label: 'B', limit: undefined }])
		expect(tabSources({ label: 'Open', filter: { status: 'open' } })).toEqual([])
		expect(tabSources(null)).toEqual([])
	})
})

describe('sources from the route', () => {
	it('fills :<name> placeholders and makes one source per listed value', () => {
		expect(resolveRouteSources([{ register: ':catalog', schema: ':schemas', label: 'X' }], { catalog: 'pub', schemas: 'news, page' }))
			.toEqual([{ register: 'pub', schema: 'news', label: 'X' }, { register: 'pub', schema: 'page', label: 'X' }])
		expect(resolveRouteSources([{ schema: ':schemas' }, { schema: 'fixed' }], {})).toEqual([{ schema: 'fixed', register: undefined }])
	})

	it('reads the sources again when the route parameter changes', async () => {
		const { reactive } = require('vue')
		const params = reactive({ schemas: 'email' })
		const read = jest.fn((source) => Promise.resolve(ROWS[source.schema] || []))
		const state = mountUnion({ register: 'mail', sources: [{ schema: ':schemas' }] }, read, () => null, () => params)
		await flushPromises()
		expect(state().unionRowsShown.value.map((row) => row.id)).toEqual(['e1', 'e2'])
		params.schemas = 'letter'
		await flushPromises()
		expect(state().unionRowsShown.value.map((row) => row.id)).toEqual(['l1'])
	})
})
