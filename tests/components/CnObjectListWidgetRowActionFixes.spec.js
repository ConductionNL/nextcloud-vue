/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Object list row actions and header controls that did nothing or hid the
 * table: a declared object-op Delete gets the store, source and row (#2148),
 * Move up / Move down carry real icons (#2144), a reorderable list marks no
 * column sortable (#2141), a column filter that matches nothing keeps the
 * table with a Clear (#2143), and header filters read the list's schema (#2142).
 */
import { shallowMount } from '@vue/test-utils'
import CnObjectListWidget from '../../src/components/CnObjectListWidget/CnObjectListWidget.vue'

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: () => Promise.resolve({ status: 200, data: { results: [], total: 0 } }) },
}))

function mountList(content, extra = {}) {
	return shallowMount(CnObjectListWidget, {
		propsData: { content: { register: 'r', schema: 's', columns: [{ key: 'name', label: 'Naam', widget: 'text' }], ...content } },
		global: { mocks: { $router: { resolve: () => ({ href: '/' }), push: jest.fn(() => Promise.resolve()) } }, stubs: { CnDataTable: true }, ...extra },
	})
}

describe('CnObjectListWidget object-op row action (#2148)', () => {
	it('hands the object store, the list source and the row to the dispatcher', () => {
		const dispatch = jest.fn(() => Promise.resolve(true))
		const w = mountList({ rowActions: [{ label: 'Verwijderen', type: 'object-op', op: 'delete' }], feedback: false }, { provide: { cnDispatchAction: dispatch } })
		const row = { id: 'o1', name: 'Een' }
		w.vm.runRowAction(w.vm.content.rowActions[0], row)
		expect(dispatch).toHaveBeenCalledTimes(1)
		const [, context] = dispatch.mock.calls[0]
		expect(context.source).toEqual({ register: 'r', schema: 's' })
		expect(context.row).toBe(row)
		expect(context.objectStore).toBeTruthy()
		expect(typeof context.objectStore.deleteObject).toBe('function')
	})

	it('adds no context to a non object-op action', () => {
		const dispatch = jest.fn()
		const w = mountList({ rowActions: [{ label: 'Open', type: 'handler', handler: 'x' }] }, { provide: { cnDispatchAction: dispatch } })
		w.vm.runRowAction(w.vm.content.rowActions[0], { id: 'o1' })
		expect(dispatch.mock.calls[0]).toHaveLength(1)
	})

	it('refetches the rows once the write succeeded', async () => {
		const dispatch = jest.fn(() => Promise.resolve(true))
		const w = mountList({ rowActions: [{ label: 'Verwijderen', type: 'object-op', op: 'delete' }], feedback: false }, { provide: { cnDispatchAction: dispatch } })
		const fetchRows = jest.spyOn(w.vm, 'fetchRows').mockImplementation(() => Promise.resolve())
		w.vm.runRowAction(w.vm.content.rowActions[0], { id: 'o1' })
		await Promise.resolve()
		await Promise.resolve()
		expect(fetchRows).toHaveBeenCalled()
	})
})

describe('CnObjectListWidget reorderable list (#2141, #2144)', () => {
	it('gives Move up / Move down icon components, not unknown icon names', () => {
		const w = mountList({ reorder: { field: 'position' } })
		const moves = w.vm.mappedRowActions.slice(-2)
		expect(moves.map((a) => typeof a.icon)).toEqual(['object', 'object'])
	})

	it('marks no column sortable while the list reorders', () => {
		const w = mountList({ reorder: { field: 'position' }, sortable: true })
		expect(w.vm.resolvedColumns.every((c) => c.sortable === false)).toBe(true)
	})
})

describe('CnObjectListWidget header filters (#2142, #2143)', () => {
	it('keeps the table when a column filter matches nothing, and clears it', async () => {
		const w = mountList({ filterable: true })
		w.vm.headerFilters = { name: ['x'] }
		w.vm.loading = false
		await w.vm.$nextTick()
		expect(w.vm.hasHeaderFilters).toBe(true)
		expect(w.find('.cn-object-list-widget__empty').exists()).toBe(false)
		w.vm.clearHeaderFilters()
		expect(w.vm.headerFilters).toEqual({})
	})

	it('passes the list schema to the table as the filter schema', async () => {
		const w = mountList({ filterable: true })
		w.vm.createSchema = { properties: { name: { type: 'string' } } }
		w.vm.loading = false
		w.vm.rows = [{ id: 'o1', name: 'Een' }]
		await w.vm.$nextTick()
		const table = w.findComponent({ name: 'CnDataTable' })
		expect(table.exists()).toBe(true)
		expect(table.attributes('filterschema') || table.props?.('filterSchema')).toBeTruthy()
	})
})

describe('CnObjectListWidget inline row action pills (widget-chrome, Klanttickets)', () => {
	const rowActions = [
		{ label: 'Archiveren', type: 'object-op', op: 'delete' },
		{ label: 'Oppakken', inline: true, variant: 'primary', visibleWhen: { field: 'status', value: 'new' }, type: 'patch', set: { status: 'in_progress', assignee: '@user' } },
		{ label: 'Beantwoorden', inline: true, visibleWhen: { field: 'status', value: 'in_progress' }, type: 'navigate', target: '/index.php/apps/pipelinq/tickets/{id}' },
	]

	it('puts the inline actions first and forwards variant and visibleWhen', () => {
		const w = mountList({ rowActions, editable: true })
		expect(w.vm.mappedRowActions.map((a) => a.label)).toEqual(['Oppakken', 'Beantwoorden', 'Edit', 'Archiveren'])
		expect(w.vm.mappedRowActions[0]).toMatchObject({ inline: true, variant: 'primary', visibleWhen: { field: 'status', value: 'new' } })
		expect(w.vm.mappedRowActions[1].variant).toBeUndefined()
	})

	it('counts only the pills that hold for the row', () => {
		const w = mountList({ rowActions, editable: true })
		expect(w.vm.rowActionsInlineFor({ id: 't1', status: 'new' })).toBe(1)
		expect(w.vm.rowActionsInlineFor({ id: 't2', status: 'in_progress' })).toBe(1)
		expect(w.vm.rowActionsInlineFor({ id: 't3', status: 'awaiting_customer' })).toBe(0)
		expect(mountList({ rowActions: [rowActions[0]] }).vm.rowActionsInlineFor({ id: 't1' })).toBe(0)
	})

	it('hands a patch action the object store, the source and the row', () => {
		const dispatch = jest.fn(() => Promise.resolve(true))
		const w = mountList({ rowActions, feedback: false }, { provide: { cnDispatchAction: dispatch } })
		const row = { id: 't1', status: 'new' }
		w.vm.runRowAction(rowActions[1], row)
		const [, context] = dispatch.mock.calls[0]
		expect(context.source).toEqual({ register: 'r', schema: 's' })
		expect(context.row).toBe(row)
		expect(typeof context.objectStore.patchObject === 'function' || typeof context.objectStore.saveObject === 'function').toBe(true)
	})
})
