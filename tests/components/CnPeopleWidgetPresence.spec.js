/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A team lead's "Team vandaag": each colleague with role and Nextcloud user
 * status, and "9 of 11 present" over the list.
 *
 * @spec openspec/changes/people-presence/specs/people-presence/spec.md
 */
import { flushPromises, mount } from '@vue/test-utils'
import CnPeopleWidget from '@/components/CnPeopleWidget/CnPeopleWidget.vue'
import { clearPeoplePages } from '@/components/CnPeopleWidget/peopleCache.js'

const users = [
	{ uid: 'sanne', displayName: 'Sanne', role: 'frontoffice' },
	{ uid: 'petra', displayName: 'Petra', role: 'handhaving' },
	{ uid: 'thomas', displayName: 'Thomas', role: 'juridische zaken' },
]
const statuses = {
	sanne: { status: 'online', message: '', icon: '' },
	petra: { status: 'online', message: 'Thuis', icon: '🏠' },
	thomas: { status: 'offline', message: '', icon: '' },
}

/**
 * Mount the widget on a source that answers the users and statuses above.
 *
 * @param {object} content The widget content.
 * @return {Promise<object>} The wrapper and the source.
 */
async function widget(content) {
	clearPeoplePages()
	const dataSource = {
		fetchPeople: jest.fn().mockResolvedValue({ users, total: 3, hasMore: false }),
		fetchStatuses: jest.fn().mockResolvedValue(statuses),
	}
	const wrapper = mount(CnPeopleWidget, { propsData: { content: { layout: 'list', ...content }, dataSource } })
	await flushPromises()
	return { wrapper, dataSource }
}

describe('CnPeopleWidget presence', () => {
	it('shows each status, the own message first, in a tone per status', async () => {
		const { wrapper } = await widget({ showFields: { role: true, status: true } })
		const shown = wrapper.findAll('[data-testid="cn-people-status"]')
		expect(shown.map((el) => el.text())).toEqual(['Present', '🏠 Thuis', 'Offline'])
		expect(shown[0].classes()).toContain('cn-people-widget__status--success')
		expect(shown[2].classes()).toContain('cn-people-widget__status--muted')
		expect(wrapper.text()).toContain('handhaving')
	})

	it('counts who is present', async () => {
		const { wrapper } = await widget({ presenceSummary: true })
		expect(wrapper.find('[data-testid="cn-people-presence"]').text()).toBe('2 of 3 present')
	})

	it('hands the count to the card header when asked, and does not draw it', async () => {
		const { wrapper } = await widget({ presenceSummary: true, presenceSummaryPlacement: 'header' })
		expect(wrapper.find('[data-testid="cn-people-presence"]').exists()).toBe(false)
		const notes = wrapper.emitted('header').map(([h]) => h.note)
		expect(notes[notes.length - 1]).toBe('2 of 3 present')
	})

	it('words the count as the placement says, in the list and in the header', async () => {
		const own = await widget({ presenceSummary: true, presenceSummaryText: "{total} collega's, {present} aanwezig" })
		expect(own.wrapper.find('[data-testid="cn-people-presence"]').text()).toBe("3 collega's, 2 aanwezig")
		const head = await widget({ presenceSummary: true, presenceSummaryPlacement: 'header', presenceSummaryText: "{total} collega's, {present} aanwezig" })
		const notes = head.wrapper.emitted('header').map(([h]) => h.note)
		expect(notes[notes.length - 1]).toBe("3 collega's, 2 aanwezig")
		const blank = await widget({ presenceSummary: true, presenceSummaryText: '  ' })
		expect(blank.wrapper.find('[data-testid="cn-people-presence"]').text()).toBe('2 of 3 present')
	})

	it('emits no header note by default', async () => {
		const { wrapper } = await widget({ presenceSummary: true })
		expect(wrapper.emitted('header')).toBeUndefined()
	})

	it('asks nothing and shows nothing without presence', async () => {
		const { wrapper, dataSource } = await widget({})
		expect(dataSource.fetchStatuses).not.toHaveBeenCalled()
		expect(wrapper.find('[data-testid="cn-people-status"]').exists()).toBe(false)
		expect(wrapper.find('[data-testid="cn-people-presence"]').exists()).toBe(false)
	})

	it('leaves everyone offline when the statuses cannot be read', async () => {
		clearPeoplePages()
		const dataSource = {
			fetchPeople: jest.fn().mockResolvedValue({ users, total: 3, hasMore: false }),
			fetchStatuses: jest.fn().mockRejectedValue(new Error('no')),
		}
		const wrapper = mount(CnPeopleWidget, { propsData: { content: { layout: 'list', showFields: { status: true } }, dataSource } })
		await flushPromises()
		expect(wrapper.findAll('[data-testid="cn-people-status"]').map((el) => el.text())).toEqual(['Offline', 'Offline', 'Offline'])
	})
})
