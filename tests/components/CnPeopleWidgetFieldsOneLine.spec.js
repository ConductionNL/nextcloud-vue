/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A people list can put a person's role, organisation and start label on one
 * line (`layout: 'list'`, `fieldsOnOneLine: true`).
 *
 * @spec openspec/changes/people-fields-one-line/specs/people-widget/spec.md#requirement-a-people-list-can-put-a-persons-fields-on-one-line
 */
import { mount } from '@vue/test-utils'
import CnPeopleWidget from '@/components/CnPeopleWidget/CnPeopleWidget.vue'

jest.mock('@nextcloud/auth', () => ({
	getCurrentUser: () => ({ uid: 'pieter', displayName: 'Pieter Jansen' }),
}))

const USERS = [
	{ uid: 'yasmina', displayName: 'Yasmina El Amrani', role: 'Permits adviser', organisation: 'Permits team' },
	{ uid: 'thomas', displayName: 'Thomas Brouwer', organisation: 'Services' },
	{ uid: 'lotte', displayName: 'Lotte Verhoeven' },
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

describe('CnPeopleWidget fields on one line', () => {
	it('joins role and organisation with a middle dot on one line', async () => {
		const wrapper = await mountWith({ layout: 'list', showSearch: false, fieldsOnOneLine: true, showFields: { role: true, organisation: true } })
		const rows = wrapper.findAll('.cn-people-widget__item')
		expect(rows.at(0).findAll('.cn-people-widget__sub').length).toBe(1)
		expect(rows.at(0).find('[data-testid="cn-people-one-line"]').text()).toBe('Permits adviser · Permits team')
		expect(rows.at(1).find('[data-testid="cn-people-one-line"]').text()).toBe('Services')
		expect(rows.at(2).find('.cn-people-widget__sub').exists()).toBe(false)
	})

	it('leaves out a field the placement hides', async () => {
		const wrapper = await mountWith({ layout: 'list', showSearch: false, fieldsOnOneLine: true, showFields: { role: true } })
		expect(wrapper.find('[data-testid="cn-people-one-line"]').text()).toBe('Permits adviser')
	})

	it('keeps one line per field by default', async () => {
		const wrapper = await mountWith({ layout: 'list', showSearch: false, showFields: { role: true, organisation: true } })
		expect(wrapper.find('[data-testid="cn-people-one-line"]').exists()).toBe(false)
		expect(wrapper.findAll('.cn-people-widget__item').at(0).findAll('.cn-people-widget__sub').length).toBe(2)
	})

	it('ignores the option outside the list layout', async () => {
		const wrapper = await mountWith({ layout: 'card', showSearch: false, fieldsOnOneLine: true })
		expect(wrapper.find('[data-testid="cn-people-one-line"]').exists()).toBe(false)
	})
})
