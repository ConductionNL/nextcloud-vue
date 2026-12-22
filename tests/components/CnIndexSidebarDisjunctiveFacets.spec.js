/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Ticking one value of a checklist facet filters the list, and the facet of
 * that filtered list holds only the ticked value. The sidebar keeps offering
 * the other values (draft + scheduled must both be tickable).
 */

const { shallowMount } = require('@vue/test-utils')
const CnIndexSidebar = require('../../src/components/CnIndexSidebar/CnIndexSidebar.vue').default

const schema = { properties: { lifecycle: { type: 'string', title: 'Status', facetable: true } } }
const filters = [{ key: 'lifecycle', label: 'Status', type: 'select' }]
const unfiltered = { lifecycle: { values: [{ value: 'draft', count: 3 }, { value: 'scheduled', count: 5 }] } }

describe('CnIndexSidebar disjunctive facets', () => {
	it('keeps the sibling values while one value is ticked', async () => {
		const wrapper = shallowMount(CnIndexSidebar, { propsData: { schema, filters, facetData: unfiltered, activeFilters: {} } })
		await wrapper.setProps({ activeFilters: { lifecycle: ['draft'] } })
		await wrapper.setProps({ facetData: { lifecycle: { values: [{ value: 'draft', count: 3 }] } } })
		expect(wrapper.vm.getFilterOptions(filters[0]).map((o) => o.id)).toEqual(['draft', 'scheduled'])
	})

	it('follows the live facet again once the selection is cleared', async () => {
		const wrapper = shallowMount(CnIndexSidebar, { propsData: { schema, filters, facetData: unfiltered, activeFilters: { lifecycle: ['draft'] } } })
		await wrapper.setProps({ activeFilters: {}, facetData: { lifecycle: { values: [{ value: 'closed', count: 1 }] } } })
		expect(wrapper.vm.getFilterOptions(filters[0]).map((o) => o.id)).toEqual(['closed'])
	})
})
