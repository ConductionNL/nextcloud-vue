/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A widget column with `countFrom` counts a related list per row, as the
 * index page does (dossiq role types 'In gebruik').
 *
 * @spec openspec/changes/object-list-row-counts/specs/object-list-row-counts/spec.md
 */
import { shallowMount } from '@vue/test-utils'
import CnObjectListWidget from '../../src/components/CnObjectListWidget/CnObjectListWidget.vue'
import { fetchListTotals } from '../../src/utils/fetchFilterCounts.js'

jest.mock('../../src/utils/fetchFilterCounts.js', () => ({
	...jest.requireActual('../../src/utils/fetchFilterCounts.js'),
	fetchListTotals: jest.fn(),
}))

const countColumn = { key: 'inUse', label: 'In gebruik', countFrom: { register: 'dossiq', schema: 'role', filter: { roleType: '@row.id' } } }

function mountWith(columns) {
	return shallowMount(CnObjectListWidget, {
		propsData: { content: { register: 'dossiq', schema: 'roleType', columns }, presetRows: [] },
		stubs: { CnDataTable: true, CnFormDialog: true },
		mocks: { t: (_app, s) => s },
	})
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('CnObjectListWidget countFrom columns', () => {
	beforeEach(() => fetchListTotals.mockReset())

	it('counts each shown row in one batch, with the row filled into the filter', async () => {
		fetchListTotals.mockResolvedValue([3, 0])
		const w = mountWith(['name', countColumn])
		w.setProps({ presetRows: [{ id: 'a', name: 'Behandelaar' }, { id: 'b', name: 'Adviseur' }] })
		await flush()
		await flush()

		expect(fetchListTotals).toHaveBeenCalledTimes(1)
		expect(fetchListTotals.mock.calls[0][0]).toEqual([
			{ register: 'dossiq', schema: 'role', filter: { roleType: 'a' } },
			{ register: 'dossiq', schema: 'role', filter: { roleType: 'b' } },
		])
		expect(w.vm.resolvedColumns[1].countFrom).toEqual(countColumn.countFrom)
		expect(w.vm.rowCountOf(countColumn, { id: 'a' })).toBe(3)
		expect(w.vm.rowCountOf(countColumn, { id: 'b' })).toBe(0)
	})

	it('reads nothing when no column counts', async () => {
		const w = mountWith(['name'])
		w.setProps({ presetRows: [{ id: 'a', name: 'Behandelaar' }] })
		await flush()

		expect(fetchListTotals).not.toHaveBeenCalled()
		expect(w.vm.rowCountColumns).toEqual([])
	})

	it('leaves a failed count unread (null) instead of zero', async () => {
		fetchListTotals.mockRejectedValue(new Error('down'))
		const w = mountWith(['name', countColumn])
		w.setProps({ presetRows: [{ id: 'a', name: 'Behandelaar' }] })
		await flush()
		await flush()

		expect(w.vm.rowCountOf(countColumn, { id: 'a' })).toBeNull()
	})
})
