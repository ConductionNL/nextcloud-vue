// SPDX-License-Identifier: EUPL-1.2
// SPDX-FileCopyrightText: 2026 Conduction B.V.

/*
 * CnObjectSidebar: a re-published `tabs` array keeps the tab the reader has
 * open while that tab is still in it (#632). Only a tab that is gone sends
 * the sidebar back to the requested or first tab.
 * @spec openspec/specs/index-page/spec.md
 */

import { mount } from '@vue/test-utils'
import CnObjectSidebar from '../../src/components/CnObjectSidebar/CnObjectSidebar.vue'

const stubs = { CnFilesTab: true, CnNotesTab: true, CnTagsTab: true, CnTasksTab: true, CnAuditTrailTab: true }
const Body = { name: 'Body', render: () => null }

/**
 * A fresh tabs array, as a consumer's computed re-publishes it.
 *
 * @param {string[]} ids The tab ids.
 * @return {object[]} The tab definitions.
 */
function tabs(ids) {
	return ids.map((id) => ({ id, label: id, component: 'Body' }))
}

function mountSidebar() {
	return mount(CnObjectSidebar, {
		propsData: {
			objectType: 'case',
			objectId: 'case-1',
			register: 'dossiq',
			schema: 'case',
			tabs: tabs(['audit', 'sharing', 'access']),
			customComponents: { Body },
		},
		global: { stubs },
	})
}

describe('CnObjectSidebar re-published tabs (#632)', () => {
	it('keeps the open tab when a fresh array still holds it', async () => {
		const wrapper = mountSidebar()
		wrapper.vm.activeTab = 'sharing'
		await wrapper.vm.$nextTick()
		await wrapper.setProps({ tabs: tabs(['audit', 'sharing', 'access']) })
		expect(wrapper.vm.activeTab).toBe('sharing')
		wrapper.unmount()
	})

	it('falls back to the first tab when the open tab is gone', async () => {
		const wrapper = mountSidebar()
		wrapper.vm.activeTab = 'sharing'
		await wrapper.vm.$nextTick()
		await wrapper.setProps({ tabs: tabs(['audit', 'access']) })
		expect(wrapper.vm.activeTab).toBe('audit')
		wrapper.unmount()
	})
})

describe('CnObjectSidebar tab request', () => {
	it('shows the first tab, and warns once, when the address names a tab that does not exist', () => {
		const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
		const wrapper = mountSidebar()
		const { tabId, canonicalising } = wrapper.vm.resolveTabRequest('nope')
		expect(tabId).toBe('audit')
		expect(canonicalising).toBe(true)
		expect(wrapper.vm.resolveTabRequest('access')).toEqual({ tabId: 'access', canonicalising: false })
		expect(warn.mock.calls.filter(([m]) => String(m).includes('"nope" tab'))).toHaveLength(1)
		warn.mockRestore()
		wrapper.unmount()
	})
})
