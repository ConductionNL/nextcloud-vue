/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A people list can draw its rows without profile links
 * (`content.profileLinks: false`) and cap its rows (`content.limit`).
 *
 * @spec openspec/changes/people-plain-rows/specs/people-plain-rows/spec.md
 */
import { mount } from '@vue/test-utils'
import CnPeopleWidget from '@/components/CnPeopleWidget/CnPeopleWidget.vue'

jest.mock('@nextcloud/auth', () => ({
	getCurrentUser: () => ({ uid: 'sanne', displayName: 'Sanne Verhoeven' }),
}))

const USERS = [
	{ uid: 'sanne', displayName: 'Sanne Verhoeven', role: 'frontoffice' },
	{ uid: 'lotte', displayName: 'Lotte de Graaf', role: 'deponeringen' },
	{ uid: 'iris', displayName: 'Iris Brouwer', role: 'UBO-register' },
]

async function mountWith(content, hasMore = false) {
	const dataSource = {
		fetchPeople: jest.fn().mockResolvedValue({ users: USERS, total: 11, hasMore }),
	}
	const wrapper = mount(CnPeopleWidget, { propsData: { content, dataSource } })
	await wrapper.vm.$nextTick()
	await Promise.resolve()
	await wrapper.vm.$nextTick()
	return wrapper
}

describe('CnPeopleWidget plain rows and limit', () => {
	it('links each row to the profile by default', async () => {
		const wrapper = await mountWith({ layout: 'list', showSearch: false })
		const rows = wrapper.findAll('.cn-people-widget__link')
		expect(rows.length).toBe(3)
		expect(rows.at(0).element.tagName).toBe('A')
		expect(rows.at(0).attributes('href')).toBeTruthy()
	})

	it('draws plain rows with profileLinks false', async () => {
		const wrapper = await mountWith({ layout: 'list', showSearch: false, profileLinks: false })
		const rows = wrapper.findAll('.cn-people-widget__link')
		expect(rows.at(0).element.tagName).toBe('DIV')
		expect(rows.at(0).attributes('href')).toBeUndefined()
		expect(rows.at(0).classes()).toContain('cn-people-widget__link--plain')
		expect(wrapper.find('a').exists()).toBe(false)
	})

	it('caps the rows at limit and offers no more', async () => {
		const wrapper = await mountWith({ layout: 'list', showSearch: false, limit: 2 }, true)
		expect(wrapper.findAll('.cn-people-widget__name').map((n) => n.text())).toEqual(['Sanne Verhoeven', 'Lotte de Graaf'])
		expect(wrapper.vm.canLoadMore).toBe(false)
	})

	it('shows every row without a limit', async () => {
		const wrapper = await mountWith({ layout: 'list', showSearch: false, limit: 0 })
		expect(wrapper.findAll('.cn-people-widget__name').length).toBe(3)
	})
})
