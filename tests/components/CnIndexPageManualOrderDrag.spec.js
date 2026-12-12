/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * @spec openspec/specs/index-page/spec.md#requirement-a-person-orders-their-own-lists-and-their-own-navigation
 */
import { shallowMount } from '@vue/test-utils'
import CnDataTable from '../../src/components/CnDataTable/CnDataTable.vue'
import CnIndexPage from '../../src/components/CnIndexPage/CnIndexPage.vue'

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))
const schema = {
	slug: 'incident',
	title: 'Incident',
	properties: { location: { type: 'string', title: 'Location' } },
}
const OBJECTS = [{ id: 'a', location: 'Kerkstraat' }, { id: 'b', location: 'Molenweg' }, { id: 'c', location: 'Stationsplein' }]

function fakePreferences() {
	const store = {}
	return {
		store,
		read: jest.fn(async (key, fallback) => (key in store ? store[key] : fallback)),
		write: jest.fn(async (key, value) => {
			store[key] = value
			return true
		}),
	}
}

function mountPage(prefs, props = {}) {
	return shallowMount(CnIndexPage, {
		props: { schema, columns: ['location'], objects: OBJECTS, viewMode: 'table', manualOrderId: 'incidents', ...props },
		global: { provide: { cnUserPreferences: prefs } },
	})
}

describe('CnIndexPage manual order: dragging a table row', () => {
	it('makes the table rows draggable when manualOrder is on', async () => {
		const w = mountPage(fakePreferences(), { manualOrder: true })
		await flush()
		expect(w.findComponent(CnDataTable).props('reorderable')).toBe(true)
	})

	it('leaves the rows fixed without manualOrder', async () => {
		const w = mountPage(fakePreferences())
		await flush()
		expect(w.findComponent(CnDataTable).props('reorderable')).toBe(false)
	})

	it('holds a dropped row in this person\'s order and stores it', async () => {
		const prefs = fakePreferences()
		const w = mountPage(prefs, { manualOrder: true })
		await flush()
		w.findComponent(CnDataTable).vm.$emit('row-move', { row: OBJECTS[2], from: 2, to: 0 })
		await flush()
		expect(w.vm.manualOrderIds).toEqual(['c', 'a', 'b'])
		expect(w.emitted('manual-order-change')[0][0]).toEqual(['c', 'a', 'b'])
		expect(prefs.write).toHaveBeenCalledWith(w.vm.manualOrderPreferenceKey(), ['c', 'a', 'b'])
		expect(w.vm.displayObjects.map((o) => o.id)).toEqual(['c', 'a', 'b'])
	})

	it('ignores a drop while a sort is active', async () => {
		const prefs = fakePreferences()
		const w = mountPage(prefs, { manualOrder: true, sortKey: 'location', sortOrder: 'desc' })
		await flush()
		expect(w.findComponent(CnDataTable).props('reorderable')).toBe(false)
		w.vm.onTableRowMove({ row: OBJECTS[2], from: 2, to: 0 })
		await flush()
		expect(prefs.write).not.toHaveBeenCalled()
	})
})
