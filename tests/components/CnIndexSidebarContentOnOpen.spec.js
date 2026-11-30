/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 */

/**
 * A closed sidebar mounts none of the library's own search and column
 * sections: on a dossiq Cases load they were ~700 of 1,657 component
 * instances (150 column checkboxes, 51 filter info popovers), all hidden.
 * They mount when the sidebar opens and stay mounted; consumer slots and the
 * saved views tab stay mounted throughout.
 */

import { mount } from '@vue/test-utils'
import CnIndexSidebar from '../../src/components/CnIndexSidebar/CnIndexSidebar.vue'

const schema = {
	title: 'Case',
	properties: {
		title: { type: 'string', title: 'Title', order: 1 },
		state: { type: 'string', title: 'State', order: 2, facetable: true, enum: ['open', 'closed'] },
	},
}
const stubs = {
	NcAppSidebar: { template: '<div><slot /></div>' },
	NcAppSidebarTab: { template: '<div><slot /></div>' },
	NcButton: { template: '<button><slot /></button>' },
	NcCheckboxRadioSwitch: { template: '<label class="stub-checkbox"><slot /></label>' },
	NcTextField: { template: '<input class="stub-search" />' },
	NcSelect: true,
	NcPopover: true,
	CnDateRangePicker: true,
	CnIcon: true,
}

function mountSidebar(props = {}) {
	return mount(CnIndexSidebar, {
		props: { schema, visibleColumns: ['title', 'state'], ...props },
		slots: {
			'search-above': '<p class="consumer-above">above</p>',
			'search-extra': '<p class="consumer-extra">extra</p>',
			'columns-extra': '<p class="consumer-columns">columns</p>',
		},
		global: { stubs },
	})
}

describe('CnIndexSidebar: its own sections mount once the sidebar has been open', () => {
	it('mounts the search field and the column list at once in a sidebar that starts open', () => {
		const wrapper = mountSidebar({ open: true })
		expect(wrapper.find('.stub-search').exists()).toBe(true)
		expect(wrapper.find('.cn-sidebar-columns').exists()).toBe(true)
	})

	it('mounts neither in a closed sidebar, but keeps the consumer slots', () => {
		const wrapper = mountSidebar({ open: false })
		expect(wrapper.find('.stub-search').exists()).toBe(false)
		expect(wrapper.find('.cn-sidebar-columns').exists()).toBe(false)
		expect(wrapper.find('.stub-checkbox').exists()).toBe(false)
		expect(wrapper.find('.consumer-above').exists()).toBe(true)
		expect(wrapper.find('.consumer-extra').exists()).toBe(true)
		expect(wrapper.find('.consumer-columns').exists()).toBe(true)
	})

	it('mounts them when the sidebar opens and keeps them when it closes again', async () => {
		const wrapper = mountSidebar({ open: false })
		await wrapper.setProps({ open: true })
		expect(wrapper.find('.stub-search').exists()).toBe(true)
		expect(wrapper.find('.cn-sidebar-columns').exists()).toBe(true)
		await wrapper.setProps({ open: false })
		expect(wrapper.find('.stub-search').exists()).toBe(true)
		expect(wrapper.find('.cn-sidebar-columns').exists()).toBe(true)
	})
})
