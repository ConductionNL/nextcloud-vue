// SPDX-License-Identifier: EUPL-1.2
// SPDX-FileCopyrightText: 2026 Conduction B.V.

/**
 * `useListView` sends a fallback `_order` only while no sort is chosen, so a
 * ranked list keeps one order across its pages and a chosen sort still wins.
 *
 * @spec openspec/changes/index-rank-field/specs/index-page/spec.md
 */

import { mount } from '@vue/test-utils'
import { defineComponent, h, reactive } from 'vue'
import { useListView } from '../../src/composables/useListView.js'

/**
 * A fake object store recording every collection fetch.
 *
 * @return {object} The store
 */
function fakeStore() {
	return reactive({
		collections: {},
		loading: {},
		pagination: {},
		facets: {},
		fetchCollection: jest.fn().mockResolvedValue([]),
		fetchSchema: jest.fn().mockResolvedValue({ title: 'T', properties: {} }),
	})
}

/**
 * Mount a host that exposes the composable as `vm.list`.
 *
 * @param {object} options The useListView options besides the store
 * @return {object} The wrapper
 */
function mountList(options) {
	const store = fakeStore()
	const Comp = defineComponent({
		setup() {
			return { list: useListView('t', { objectStore: store, ...options }) }
		},
		render() {
			return h('div')
		},
	})
	return mount(Comp)
}

describe('useListView fallbackOrder', () => {
	it('sends the fallback order while no sort is chosen', () => {
		const w = mountList({ fallbackOrder: () => ({ rank: 'asc' }) })

		expect(w.vm.list.buildParams(2)._order).toEqual({ rank: 'asc' })
	})

	it('accepts a plain map as well as a getter', () => {
		const w = mountList({ fallbackOrder: { rank: 'asc' } })

		expect(w.vm.list.buildParams(1)._order).toEqual({ rank: 'asc' })
	})

	it('sends the chosen sort instead of the fallback', () => {
		const w = mountList({ fallbackOrder: () => ({ rank: 'asc' }), defaultSortKeys: [{ key: 'title', order: 'desc' }] })

		expect(w.vm.list.buildParams(1)._order).toEqual({ title: 'desc' })
	})

	it('sends no order when the getter answers null or none is given', () => {
		expect(mountList({ fallbackOrder: () => null }).vm.list.buildParams(1)._order).toBeUndefined()
		expect(mountList({}).vm.list.buildParams(1)._order).toBeUndefined()
	})
})
