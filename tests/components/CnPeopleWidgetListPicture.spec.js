/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A people list can draw its initials as a stand-in for the person's picture
 * (`layout: 'list'`, `listAvatar: 'picture'`).
 *
 * @spec openspec/specs/people-widget/spec.md#requirement-a-people-list-can-draw-its-initials-as-a-picture
 */
import { mount } from '@vue/test-utils'
import CnPeopleWidget from '@/components/CnPeopleWidget/CnPeopleWidget.vue'

jest.mock('@nextcloud/auth', () => ({
	getCurrentUser: () => ({ uid: 'sanne', displayName: 'Sanne Verhoeven' }),
}))

const USERS = [
	{ uid: 'yasmina', displayName: 'Yasmina El Amrani', avatarUrl: '/avatar/yasmina/64' },
	{ uid: 'thomas', displayName: 'Thomas Brouwer', avatarUrl: '/avatar/thomas/64' },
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

describe('CnPeopleWidget list picture', () => {
	it('draws the initials as an image named after the person', async () => {
		const wrapper = await mountWith({ layout: 'list', listAvatar: 'picture', showSearch: false })
		const badges = wrapper.findAll('[data-testid="cn-people-list-initials"]')
		expect(badges.map((badge) => badge.text())).toEqual(['YE', 'TB'])
		const first = badges.at(0)
		expect(first.attributes('role')).toBe('img')
		expect(first.attributes('aria-label')).toBe('Picture of Yasmina El Amrani')
		expect(first.attributes('aria-hidden')).toBeUndefined()
		expect(first.classes()).toContain('cn-people-widget__list-initials--picture')
		expect(wrapper.find('.cn-people-widget__avatar').exists()).toBe(false)
	})

	it('keeps plain initials hidden decoration', async () => {
		const wrapper = await mountWith({ layout: 'list', listAvatar: 'initials', showSearch: false })
		const first = wrapper.find('[data-testid="cn-people-list-initials"]')
		expect(first.attributes('aria-hidden')).toBe('true')
		expect(first.attributes('role')).toBeUndefined()
		expect(first.classes()).not.toContain('cn-people-widget__list-initials--picture')
	})

	it('ignores the option outside the list layout', async () => {
		const wrapper = await mountWith({ layout: 'card', listAvatar: 'picture' })
		expect(wrapper.find('[data-testid="cn-people-list-initials"]').exists()).toBe(false)
	})
})
