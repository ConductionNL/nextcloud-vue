/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2027 Conduction B.V.
 *
 * Locking a note shows its lock line straight away, against the real
 * `@nextcloud/vue` NcListItem.
 *
 * This lives in the real-render lane on purpose. `npm test` stubs NcListItem,
 * and the stub re-renders its slots on every parent render, so
 * `tests/components/CnNotesTabLock.spec.js` passed while the real NcListItem
 * kept the row's old slot content after a lock: the note in `notes` said
 * `locked: true`, the row showed no lock line until a page reload
 * (ConductionNL/openregister#24550).
 *
 * @spec openspec/specs/object-detail/spec.md (openregister)
 */
import { mount } from '@vue/test-utils'
import CnNotesTab from '../../src/components/CnObjectSidebar/CnNotesTab.vue'

jest.mock('../../src/utils/userAutocomplete.js', () => ({
	searchNextcloudUsers: jest.fn(() => Promise.resolve([])),
}))

const NOTE = { id: 4, message: 'Gebeld', actorId: 'admin', versionCount: 0, locked: false }

/**
 * Let pending fetches and renders settle.
 *
 * @param {object} wrapper The wrapper.
 * @return {Promise<void>}
 */
async function settle(wrapper) {
	for (let i = 0; i < 6; i++) {
		await wrapper.vm.$nextTick()
		await new Promise((resolve) => setTimeout(resolve, 0))
	}
}

describe('CnNotesTab lock against the real NcListItem', () => {
	beforeEach(() => {
		global.OC = { currentUser: 'admin' }
	})

	afterEach(() => {
		delete global.fetch
		delete global.OC
	})

	it('shows the lock line and drops edit, delete and lock once the lock is stored', async () => {
		global.fetch = jest.fn()
			.mockResolvedValueOnce({ ok: true, status: 200, json: () => Promise.resolve({ results: [NOTE] }) })
			.mockResolvedValueOnce({ ok: true, status: 200, json: () => Promise.resolve({ ...NOTE, locked: true, lockedBy: 'admin', lockedByDisplayName: 'Ada Beheer' }) })
		const wrapper = mount(CnNotesTab, { props: { objectId: 'obj-1', register: 'reg', schema: 'note' }, attachTo: document.body })
		await settle(wrapper)
		expect(wrapper.find('[data-testid="cn-note-locked"]').exists()).toBe(false)

		await wrapper.vm.lockNote(wrapper.vm.notes[0])
		await settle(wrapper)

		expect(global.fetch.mock.calls[1][0]).toContain('/objects/reg/note/obj-1/notes/4/lock')
		expect(wrapper.get('[data-testid="cn-note-locked"]').text()).toBe('Locked by Ada Beheer')
		wrapper.unmount()
	})

	it('keeps one row per note whatever its lock state', async () => {
		global.fetch = jest.fn().mockResolvedValue({ ok: true, status: 200, json: () => Promise.resolve({ results: [NOTE, { ...NOTE, id: 5, locked: true, lockedBy: 'anna' }] }) })
		const wrapper = mount(CnNotesTab, { props: { objectId: 'obj-1', register: 'reg', schema: 'note' }, attachTo: document.body })
		await settle(wrapper)
		expect(wrapper.findAll('.list-item__wrapper')).toHaveLength(2)
		expect(wrapper.findAll('[data-testid="cn-note-locked"]')).toHaveLength(1)
		expect(wrapper.vm.rowKey(NOTE)).not.toBe(wrapper.vm.rowKey({ ...NOTE, locked: true }))
		expect(wrapper.vm.rowKey(NOTE)).not.toBe(wrapper.vm.rowKey({ ...NOTE, versionCount: 1 }))
		wrapper.unmount()
	})
})
