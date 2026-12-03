/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * `content.showUnreadRows: false` turns off the table's unread marking; unset keeps it.
 *
 * @spec openspec/changes/object-list-show-unread-rows/specs/object-list-show-unread-rows/spec.md
 */
import { shallowMount } from '@vue/test-utils'
import CnDataTable from '../../src/components/CnDataTable/CnDataTable.vue'
import CnObjectListWidget from '../../src/components/CnObjectListWidget/CnObjectListWidget.vue'

function mountWith(content) {
	return shallowMount(CnObjectListWidget, {
		propsData: { content: { register: 'r', schema: 'case', columns: [{ key: 'title', label: 'Zaak' }], ...content } },
		stubs: { CnFormDialog: true },
		mocks: { t: (_app, s) => s },
	})
}

describe('CnObjectListWidget showUnreadRows', () => {
	it('keeps the unread marking when unset', async () => {
		const w = mountWith({})
		w.vm.rows = [{ id: 1, title: 'A', '@self': { unread: true } }]
		await w.vm.$nextTick()
		expect(w.vm.showUnreadRows).toBe(true)
		expect(w.findComponent(CnDataTable).props('showUnread')).toBe(true)
	})

	it('turns it off when false', async () => {
		const w = mountWith({ showUnreadRows: false })
		w.vm.rows = [{ id: 1, title: 'A', '@self': { unread: true } }]
		await w.vm.$nextTick()
		expect(w.vm.showUnreadRows).toBe(false)
		expect(w.findComponent(CnDataTable).props('showUnread')).toBe(false)
	})
})
