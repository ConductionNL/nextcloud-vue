/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A note can be locked from the notes tab, and a locked note shows who locked
 * it and offers no edit, delete or lock any more.
 *
 * @spec openspec/changes/notes-leaf-rich-text-lock-export/specs/object-interactions/spec.md (openregister)
 */
import { mount } from '@vue/test-utils'
import CnNotesTab from '../../src/components/CnObjectSidebar/CnNotesTab.vue'
import { searchNextcloudUsers } from '../../src/utils/userAutocomplete.js'

jest.mock('../../src/utils/userAutocomplete.js', () => ({
	searchNextcloudUsers: jest.fn(),
}))

const PROPS = { objectId: 'obj-1', register: 'reg', schema: 'note' }
const OWN_NOTE = { id: 4, message: '# Contact\nGebeld', actorId: 'admin', versionCount: 0, locked: false }

/**
 * Flush pending promise callbacks a few times.
 *
 * @param {object} wrapper The wrapper.
 * @return {Promise<void>}
 */
async function flush(wrapper) {
	for (let i = 0; i < 4; i++) {
		await wrapper.vm.$nextTick()
	}
}

describe('CnNotesTab lock', () => {
	beforeEach(() => {
		global.OC = { currentUser: 'admin' }
		searchNextcloudUsers.mockResolvedValue([])
	})

	afterEach(() => {
		delete global.fetch
		delete global.OC
	})

	it('the author sees a lock action beside edit and delete', async () => {
		global.fetch = jest.fn().mockResolvedValue({ ok: true, status: 200, json: () => Promise.resolve({ results: [OWN_NOTE] }) })
		const wrapper = mount(CnNotesTab, { props: PROPS })
		await flush(wrapper)

		expect(wrapper.find('[data-testid="cn-note-lock-action"]').exists()).toBe(true)
		expect(wrapper.find('[data-testid="cn-note-edit-action"]').exists()).toBe(true)
		expect(wrapper.find('[data-testid="cn-note-locked"]').exists()).toBe(false)
	})

	it('locking posts to the lock route, then the badge shows and edit and delete are gone', async () => {
		global.fetch = jest.fn()
			.mockResolvedValueOnce({ ok: true, status: 200, json: () => Promise.resolve({ results: [OWN_NOTE] }) })
			.mockResolvedValueOnce({ ok: true, status: 200, json: () => Promise.resolve({ ...OWN_NOTE, locked: true, lockedBy: 'admin', lockedByDisplayName: 'Ada Beheer' }) })
		const wrapper = mount(CnNotesTab, { props: PROPS })
		await flush(wrapper)

		await wrapper.get('[data-testid="cn-note-lock-action"]').trigger('click')
		await flush(wrapper)

		const [url, init] = global.fetch.mock.calls[1]
		expect(url).toContain('/objects/reg/note/obj-1/notes/4/lock')
		expect(init.method).toBe('POST')
		expect(wrapper.get('[data-testid="cn-note-locked"]').text()).toBe('Locked by Ada Beheer')
		expect(wrapper.find('[data-testid="cn-note-edit-action"]').exists()).toBe(false)
		expect(wrapper.find('[data-testid="cn-note-delete-action"]').exists()).toBe(false)
		expect(wrapper.find('[data-testid="cn-note-lock-action"]').exists()).toBe(false)
	})

	it('a note that arrives locked offers no edit', async () => {
		global.fetch = jest.fn().mockResolvedValue({ ok: true, status: 200, json: () => Promise.resolve({ results: [{ ...OWN_NOTE, locked: true, lockedBy: 'anna' }] }) })
		const wrapper = mount(CnNotesTab, { props: PROPS })
		await flush(wrapper)

		expect(wrapper.get('[data-testid="cn-note-locked"]').text()).toBe('Locked by anna')
		expect(wrapper.find('[data-testid="cn-note-edit-action"]').exists()).toBe(false)
	})
})
