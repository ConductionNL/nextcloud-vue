/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A people list can end each row with the day of the person's next birthday
 * (`layout: 'list'`, `birthdayDay: true`).
 *
 * @spec openspec/changes/people-birthday-day/specs/people-widget/spec.md#requirement-a-people-list-can-end-each-row-with-the-day-of-the-next-birthday
 */
import { mount } from '@vue/test-utils'
import CnPeopleWidget from '@/components/CnPeopleWidget/CnPeopleWidget.vue'

jest.mock('@nextcloud/auth', () => ({
	getCurrentUser: () => ({ uid: 'pieter', displayName: 'Pieter Jansen' }),
}))

jest.mock('@nextcloud/l10n', () => ({
	getLanguage: () => 'en',
	translate: (app, text) => text,
	translatePlural: (app, one, many, count) => (count === 1 ? one : many),
}))

/**
 * A birthdate in 1985 on the day `days` from today.
 *
 * @param {number} days Days from today.
 * @return {string} YYYY-MM-DD.
 */
function bornIn(days) {
	const now = new Date()
	const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days)
	return `1985-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`
}

const USERS = [
	{ uid: 'sanne', displayName: 'Sanne de Vries', organisation: 'Public services', birthdate: bornIn(0) },
	{ uid: 'kees', displayName: 'Kees Mulder', organisation: 'Neighbourhood management', birthdate: bornIn(1) },
	{ uid: 'fatima', displayName: 'Fatima Ouali', organisation: 'Finance', birthdate: bornIn(3) },
	{ uid: 'anouk', displayName: 'Anouk Bakker' },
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

describe('CnPeopleWidget birthday day', () => {
	it('ends each row with today, tomorrow or the weekday of the next birthday', async () => {
		const wrapper = await mountWith({ layout: 'list', showSearch: false, sortBy: 'birthday', birthdayDay: true })
		const rows = wrapper.findAll('.cn-people-widget__item')
		const day = (index) => rows.at(index).find('[data-testid="cn-people-birthday-day"]')
		expect(day(0).text()).toBe('Today')
		expect(day(0).classes()).toContain('cn-people-widget__day--today')
		expect(day(1).text()).toBe('Tomorrow')
		expect(day(1).classes()).not.toContain('cn-people-widget__day--today')
		const weekday = new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate() + 3).toLocaleDateString('en', { weekday: 'long' })
		expect(day(2).text()).toBe(weekday)
		expect(day(3).exists()).toBe(false)
	})

	it('counts a birthday that has passed this year to next year', () => {
		const wrapper = mount(CnPeopleWidget, { propsData: { content: { layout: 'list' }, dataSource: { fetchPeople: jest.fn().mockResolvedValue({ users: [] }) } } })
		const now = new Date(2027, 2, 10)
		expect(wrapper.vm.birthdayDayOf({ birthdate: '1985-03-09' }, now).days).toBe(365)
		expect(wrapper.vm.birthdayDayOf({ birthdate: '1984-02-29' }, now).days).toBe(356)
		expect(wrapper.vm.birthdayDayOf({ birthdate: '1984-02-29' }, new Date(2026, 2, 10)).days).toBe(355)
		expect(wrapper.vm.birthdayDayOf({ birthdate: '1985-03-20' }, now).label).toBe('Mar 20')
		expect(wrapper.vm.birthdayDayOf({ birthdate: 'soon' }, now)).toBeNull()
	})

	it('shows no day by default', async () => {
		const wrapper = await mountWith({ layout: 'list', showSearch: false, sortBy: 'birthday' })
		expect(wrapper.find('[data-testid="cn-people-birthday-day"]').exists()).toBe(false)
	})
})
