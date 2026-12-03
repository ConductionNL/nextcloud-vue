/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A people list can mark each status with a dot (`content.statusMarker`),
 * choose a tone per message or status (`content.statusTones`) and leave out
 * a message's emoji (`content.statusIcons: false`).
 *
 * @spec openspec/changes/people-status-look/specs/people-status-look/spec.md
 */
import { mount } from '@vue/test-utils'
import CnPeopleWidget from '@/components/CnPeopleWidget/CnPeopleWidget.vue'

jest.mock('@nextcloud/auth', () => ({
	getCurrentUser: () => ({ uid: 'ruud', displayName: 'Ruud Hofstede' }),
}))

const USERS = [
	{ uid: 'sanne', displayName: 'Sanne Verhoeven' },
	{ uid: 'petra', displayName: 'Petra Kwakman' },
	{ uid: 'thomas', displayName: 'Thomas Akkerman' },
]
const STATUSES = {
	sanne: { status: 'online', message: 'Aanwezig' },
	petra: { status: 'online', message: 'Thuis', icon: '🏠' },
	thomas: { status: 'away', message: 'Verlof' },
}

async function mountWith(extra) {
	const dataSource = {
		fetchPeople: jest.fn().mockResolvedValue({ users: USERS, total: 3, hasMore: false }),
		fetchStatuses: jest.fn().mockResolvedValue(STATUSES),
	}
	const content = { layout: 'list', showSearch: false, showFields: { status: true }, ...extra }
	const wrapper = mount(CnPeopleWidget, { propsData: { content, dataSource } })
	for (let i = 0; i < 4; i++) {
		await Promise.resolve()
		await wrapper.vm.$nextTick()
	}
	return wrapper.findAll('[data-testid="cn-people-status"]')
}

describe('CnPeopleWidget status look', () => {
	it('keeps today\'s look by default', async () => {
		const statuses = await mountWith({})
		expect(statuses.length).toBe(3)
		expect(statuses.at(0).classes()).toContain('cn-people-widget__status--success')
		expect(statuses.at(1).classes()).toContain('cn-people-widget__status--success')
		expect(statuses.at(1).text()).toBe('🏠 Thuis')
		expect(statuses.at(2).classes()).toContain('cn-people-widget__status--warning')
		expect(statuses.at(0).classes()).not.toContain('cn-people-widget__status--dot')
	})

	it('draws a dot with statusMarker dot', async () => {
		const statuses = await mountWith({ statusMarker: 'dot' })
		expect(statuses.at(0).classes()).toContain('cn-people-widget__status--dot')
	})

	it('picks the tone by message before status and ignores unknown tones', async () => {
		const statuses = await mountWith({ statusTones: { Thuis: 'info', away: 'muted', Aanwezig: 'purple' } })
		expect(statuses.at(0).classes()).toContain('cn-people-widget__status--success')
		expect(statuses.at(1).classes()).toContain('cn-people-widget__status--info')
		expect(statuses.at(2).classes()).toContain('cn-people-widget__status--muted')
	})

	it('leaves out the emoji with statusIcons false', async () => {
		const statuses = await mountWith({ statusIcons: false })
		expect(statuses.at(1).text()).toBe('Thuis')
	})
})
