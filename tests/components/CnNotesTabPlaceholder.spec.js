/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The composer placeholder a manifest writes (`props.addNotePlaceholder`) is a
 * manifest text like a tab label: it reads in the reader's language through the
 * host app's translate. Dossiq's Notities tab showed its English source key to a
 * Dutch reader (board DqCaseNotes: "Schrijf een notitie bij deze zaak").
 */

import { flushPromises, mount } from '@vue/test-utils'
import CnNotesTab from '../../src/components/CnObjectSidebar/CnNotesTab.vue'

jest.mock('../../src/utils/userAutocomplete.js', () => ({
	searchNextcloudUsers: jest.fn().mockResolvedValue([]),
}))

const PROPS = { objectId: 'obj-1', register: 'reg', schema: 'note' }

beforeEach(() => {
	global.OC = { currentUser: 'pieter' }
	global.fetch = jest.fn().mockResolvedValue({ ok: true, status: 200, json: () => Promise.resolve({ results: [] }) })
})

/**
 * The placeholder the composer receives.
 *
 * @param {object} wrapper The mounted notes tab.
 * @return {string} The placeholder.
 */
function placeholderOf(wrapper) {
	return wrapper.findComponent({ name: 'CnNoteComposer' }).props('placeholder')
}

describe('CnNotesTab composer placeholder', () => {
	it('reads a manifest placeholder through the host translate', async () => {
		const catalogue = { 'Write a note on this case.': 'Schrijf een notitie bij deze zaak.' }
		const wrapper = mount(CnNotesTab, {
			props: { ...PROPS, addNotePlaceholder: 'Write a note on this case.' },
			global: { provide: { cnTranslate: (key) => catalogue[key] ?? key } },
		})
		await flushPromises()
		expect(placeholderOf(wrapper)).toBe('Schrijf een notitie bij deze zaak.')
	})

	it('keeps the placeholder as written without a host translate', async () => {
		const wrapper = mount(CnNotesTab, { props: { ...PROPS, addNotePlaceholder: 'Write a note on this case.' } })
		await flushPromises()
		expect(placeholderOf(wrapper)).toBe('Write a note on this case.')
	})
})
