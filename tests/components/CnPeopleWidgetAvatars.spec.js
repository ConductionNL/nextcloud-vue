/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The people widget can draw a row of initials (`layout: 'avatars'`).
 *
 * @spec openspec/changes/people-widget-avatars/specs/people-widget/spec.md#requirement-the-people-widget-can-draw-a-row-of-initials
 */
import { mount } from '@vue/test-utils'
import CnPeopleWidget from '@/components/CnPeopleWidget/CnPeopleWidget.vue'

jest.mock('@nextcloud/auth', () => ({
	getCurrentUser: () => ({ uid: 'sanne', displayName: 'Sanne Verhoeven' }),
}))

const USERS = [
	{ uid: 'sanne', displayName: 'Sanne Verhoeven' },
	{ uid: 'lotte', displayName: 'Lotte de Graaf' },
	{ uid: 'noor', displayName: 'Noor El Idrissi' },
	{ uid: 'ruud', displayName: 'Ruud Hofstede' },
	{ uid: 'cher', displayName: 'Cher' },
]

/**
 * Mount the widget over the users and let the first page land.
 *
 * @param {object} content The widget content.
 * @return {Promise<object>} The wrapper.
 */
async function mountWith(content) {
	const dataSource = {
		fetchPeople: jest.fn().mockResolvedValue({ users: USERS, total: USERS.length, hasMore: false }),
	}
	const wrapper = mount(CnPeopleWidget, { propsData: { content, dataSource } })
	await wrapper.vm.$nextTick()
	await Promise.resolve()
	await wrapper.vm.$nextTick()
	return wrapper
}

describe('CnPeopleWidget avatars layout', () => {
	it('draws one initials badge per person, titled and linked to the profile', async () => {
		const wrapper = await mountWith({ layout: 'avatars', showSearch: false })
		expect(wrapper.classes()).toContain('cn-people-widget--avatars')
		const badges = wrapper.findAll('.cn-people-widget__initials')
		expect(badges.length).toBe(5)
		expect(badges.map((badge) => badge.text())).toEqual(['SV', 'LG', 'NE', 'RH', 'C'])
		expect(badges[1].attributes('title')).toBe('Lotte de Graaf')
		expect(badges[1].attributes('href')).toBe('/u/lotte')
		expect(wrapper.find('.cn-people-widget__items').exists()).toBe(false)
	})

	it('marks the signed-in user and the highlighted users', async () => {
		const wrapper = await mountWith({ layout: 'avatars', highlightUsers: ['ruud'] })
		const badges = wrapper.findAll('.cn-people-widget__initials')
		expect(badges[0].classes()).toContain('cn-people-widget__initials--me')
		expect(badges[3].classes()).toContain('cn-people-widget__initials--highlight')
		expect(badges[1].classes()).not.toContain('cn-people-widget__initials--me')
		expect(badges[1].classes()).not.toContain('cn-people-widget__initials--highlight')
	})

	it('keeps the grid layout by default', async () => {
		const wrapper = await mountWith({})
		expect(wrapper.classes()).toContain('cn-people-widget--grid')
		expect(wrapper.find('.cn-people-widget__avatars').exists()).toBe(false)
	})
})
