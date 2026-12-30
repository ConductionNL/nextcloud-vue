/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Given an index with reorder: { field: 'position' }, when the user moves a
 * row, the order is saved on the records.
 *
 * @spec openspec/changes/computed-fields-and-buckets/specs/computed-fields/spec.md
 */
import { shallowMount } from '@vue/test-utils'
import CnDataTable from '../../src/components/CnDataTable/CnDataTable.vue'
import CnIndexPage from '../../src/components/CnIndexPage/CnIndexPage.vue'
import { patchObject } from '../../src/utils/objectWrite.js'

jest.mock('../../src/utils/objectWrite.js', () => ({
	...jest.requireActual('../../src/utils/objectWrite.js'),
	patchObject: jest.fn(async () => ({})),
}))

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))
const schema = { slug: 'task', title: 'Task', properties: { title: { type: 'string', title: 'Title' }, position: { type: 'integer' } } }
const OBJECTS = [{ id: 'a', title: 'One', position: 1 }, { id: 'b', title: 'Two', position: 2 }, { id: 'c', title: 'Three', position: 3 }]

function mountPage(props = {}) {
	return shallowMount(CnIndexPage, {
		props: { schema, register: 'planninq', columns: ['title'], objects: OBJECTS, viewMode: 'table', ...props },
	})
}

describe('CnIndexPage reorder saved on the records', () => {
	beforeEach(() => patchObject.mockClear())

	it('makes the rows draggable when reorder names a field', async () => {
		const w = mountPage({ reorder: { field: 'position' } })
		await flush()
		expect(w.findComponent(CnDataTable).props('reorderable')).toBe(true)
	})

	it('writes the new positions of the moved rows and announces the order', async () => {
		const w = mountPage({ reorder: { field: 'position' } })
		await flush()
		w.findComponent(CnDataTable).vm.$emit('row-move', { row: OBJECTS[2], from: 2, to: 0 })
		await flush()
		expect(patchObject.mock.calls.map(([url, patch]) => [url.split('/').pop(), patch])).toEqual([
			['c', { position: 1 }],
			['a', { position: 2 }],
			['b', { position: 3 }],
		])
		expect(w.emitted('record-order-change')[0][0]).toEqual(['c', 'a', 'b'])
		expect(w.emitted('manual-order-change')).toBeUndefined()
	})

	it('moves a row one place down with the keyboard half', async () => {
		const w = mountPage({ reorder: { field: 'position' } })
		await flush()
		await w.vm.moveRowByHand('a', 1)
		expect(patchObject.mock.calls.map(([url, patch]) => [url.split('/').pop(), patch])).toEqual([
			['b', { position: 1 }],
			['a', { position: 2 }],
		])
	})

	it('writes nothing without reorder', async () => {
		const w = mountPage()
		await flush()
		expect(w.findComponent(CnDataTable).props('reorderable')).toBe(false)
		w.findComponent(CnDataTable).vm.$emit('row-move', { row: OBJECTS[2], from: 2, to: 0 })
		await flush()
		expect(patchObject).not.toHaveBeenCalled()
	})
})

describe('CnIndexPage inline edit saved on the record', () => {
	beforeEach(() => patchObject.mockClear())

	it('writes a cell-edit from the table onto the record and tells the host', async () => {
		const w = mountPage()
		await flush()
		w.findComponent(CnDataTable).vm.$emit('cell-edit', { row: OBJECTS[1], key: 'title', value: 'Second' })
		await flush()
		expect(patchObject.mock.calls.map(([url, patch]) => [url.split('/').pop(), patch])).toEqual([['b', { title: 'Second' }]])
		expect(w.emitted('cell-edit')[0][0]).toEqual({ id: 'b', key: 'title', value: 'Second' })
	})
})
