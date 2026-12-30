/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A menu item's own `expanded` opens or closes its group at mount, over the
 * tree's `expandedByDefault` (board LpToday: Organisation closed in an open tree).
 */
import { mount } from '@vue/test-utils'
import CnMenuWidget from '@/components/CnMenuWidget/CnMenuWidget.vue'

function items(organisation = {}) {
	return [
		{ label: 'Work', url: '', icon: '', children: [{ label: 'Programmes', url: '/p', icon: '', children: [] }] },
		{ label: 'Organisation', url: '', icon: '', children: [{ label: 'Board', url: '/b', icon: '', children: [] }], ...organisation },
	]
}

function labels(wrapper) {
	return wrapper.findAll('.cn-menu-tree-node__label').map((l) => l.text())
}

describe('CnMenuWidget item expanded', () => {
	it('keeps a group with expanded false closed in an open tree', () => {
		const wrapper = mount(CnMenuWidget, { propsData: { content: { style: 'tree', expandedByDefault: true, items: items({ expanded: false }) } } })
		expect(labels(wrapper)).toEqual(['Work', 'Programmes', 'Organisation'])
	})

	it('opens a group with expanded true in a closed tree', () => {
		const wrapper = mount(CnMenuWidget, { propsData: { content: { style: 'tree', expandedByDefault: false, items: items({ expanded: true }) } } })
		expect(labels(wrapper)).toEqual(['Work', 'Organisation', 'Board'])
	})

	it('follows expandedByDefault when the item says nothing', () => {
		const wrapper = mount(CnMenuWidget, { propsData: { content: { style: 'tree', expandedByDefault: true, items: items() } } })
		expect(labels(wrapper)).toEqual(['Work', 'Programmes', 'Organisation', 'Board'])
	})
})
