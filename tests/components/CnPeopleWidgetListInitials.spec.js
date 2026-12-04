/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A people list can start each row with an initials badge
 * (`layout: 'list'`, `listAvatar: 'initials'`).
 *
 * @spec openspec/changes/people-list-initials/specs/people-widget/spec.md#requirement-a-people-list-can-start-each-row-with-initials
 */
import { mount } from '@vue/test-utils'
import CnPeopleWidget from '@/components/CnPeopleWidget/CnPeopleWidget.vue'

jest.mock('@nextcloud/auth', () => ({
	getCurrentUser: () => ({ uid: 'sanne', displayName: 'Sanne Verhoeven' }),
}))

const USERS = [
	{ uid: 'sanne', displayName: 'Sanne Verhoeven', role: 'frontoffice', avatarUrl: '/avatar/sanne/64' },
	{ uid: 'lotte', displayName: 'Lotte de Graaf', role: 'deponeringen', avatarUrl: '/avatar/lotte/64' },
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

describe('CnPeopleWidget list initials', () => {
	it('starts each list row with an initials badge instead of the picture', async () => {
		const wrapper = await mountWith({ layout: 'list', listAvatar: 'initials', showSearch: false })
		const badges = wrapper.findAll('[data-testid="cn-people-list-initials"]')
		expect(badges.map((badge) => badge.text())).toEqual(['SV', 'LG'])
		expect(wrapper.find('.cn-people-widget__avatar').exists()).toBe(false)
		expect(wrapper.findAll('.cn-people-widget__sub').at(0).text()).toBe('frontoffice')
	})

	it('keeps the profile picture by default', async () => {
		const wrapper = await mountWith({ layout: 'list', showSearch: false })
		expect(wrapper.findAll('.cn-people-widget__avatar').length).toBe(2)
		expect(wrapper.find('[data-testid="cn-people-list-initials"]').exists()).toBe(false)
	})

	it('draws no initials badge when the avatar is switched off', async () => {
		const wrapper = await mountWith({ layout: 'list', listAvatar: 'initials', showFields: { avatar: false } })
		expect(wrapper.find('[data-testid="cn-people-list-initials"]').exists()).toBe(false)
	})

	it('ignores the option outside the list layout', async () => {
		const wrapper = await mountWith({ layout: 'card', listAvatar: 'initials' })
		expect(wrapper.find('[data-testid="cn-people-list-initials"]').exists()).toBe(false)
	})
})
