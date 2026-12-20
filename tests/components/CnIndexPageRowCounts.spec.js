/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * @spec openspec/changes/screens-relation-pages/specs/relation-pages/spec.md#requirement-a-list-column-can-count-related-objects-per-row
 */
import { shallowMount } from '@vue/test-utils'
import CnIndexPage from '../../src/components/CnIndexPage/CnIndexPage.vue'
import { fetchListTotals } from '../../src/utils/fetchFilterCounts.js'

jest.mock('../../src/utils/fetchFilterCounts.js', () => ({
	...jest.requireActual('../../src/utils/fetchFilterCounts.js'),
	fetchListTotals: jest.fn((lists) => Promise.resolve(lists.map(({ filter }) => ({ o1: 3, o2: 0 })[filter.requester] ?? null))),
}))

const COLUMNS = [
	{ key: 'name', label: 'Naam' },
	{ key: 'openCases', label: 'Lopende zaken', countFrom: { register: 'r', schema: 'case', filter: { requester: '@row.id', 'status[ne]': 'closed' } } },
]
const OBJECTS = [{ id: 'o1', name: 'Bakkerij De Korf' }, { id: 'o2', name: 'Garage Molenzicht' }, { id: 'o3', name: 'Kapsalon Knip' }]

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('CnIndexPage per-row count column', () => {
	beforeEach(() => fetchListTotals.mockClear())

	it('counts each visible row once, as one batch, with the row filled into the filter', async () => {
		const w = shallowMount(CnIndexPage, { props: { columns: COLUMNS, objects: OBJECTS, schema: { properties: {} } } })
		await flush()
		await flush()
		expect(fetchListTotals).toHaveBeenCalledTimes(1)
		expect(fetchListTotals.mock.calls[0][0]).toEqual([
			{ register: 'r', schema: 'case', filter: { requester: 'o1', 'status[ne]': 'closed' } },
			{ register: 'r', schema: 'case', filter: { requester: 'o2', 'status[ne]': 'closed' } },
			{ register: 'r', schema: 'case', filter: { requester: 'o3', 'status[ne]': 'closed' } },
		])
		const col = w.vm.rowCountColumns[0]
		expect(w.vm.rowCountOf(col, OBJECTS[0])).toBe(3)
		expect(w.vm.rowCountOf(col, OBJECTS[1])).toBe(0)
		expect(w.vm.rowCountOf(col, OBJECTS[2])).toBeNull()
	})

	it('asks nothing without a counting column, and leaves a column a consumer slot draws', async () => {
		shallowMount(CnIndexPage, { props: { columns: [COLUMNS[0]], objects: OBJECTS, schema: { properties: {} } } })
		const slotted = shallowMount(CnIndexPage, {
			props: { columns: COLUMNS, objects: OBJECTS, schema: { properties: {} } },
			slots: { 'column-openCases': '<b>own</b>' },
		})
		await flush()
		await flush()
		expect(slotted.vm.rowCountColumns).toEqual([])
		expect(fetchListTotals).not.toHaveBeenCalled()
	})
})
