/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A people list can put chosen people first (`content.order`), and its
 * presence line counts everyone loaded, also those a `limit` keeps off the list.
 *
 * @spec openspec/changes/people-chosen-order/specs/people-chosen-order/spec.md
 */
import { flushPromises, mount } from '@vue/test-utils'
import CnPeopleWidget from '@/components/CnPeopleWidget/CnPeopleWidget.vue'
import { clearPeoplePages } from '@/components/CnPeopleWidget/peopleCache.js'

const NAMES = ['bas', 'esmee', 'iris', 'lotte', 'marco', 'noor', 'petra', 'ruud', 'sanne', 'thomas', 'yusuf']
const users = NAMES.map((uid) => ({ uid, displayName: uid }))
const statuses = Object.fromEntries(NAMES.filter((uid) => uid !== 'bas' && uid !== 'esmee')
	.map((uid) => [uid, { status: uid === 'thomas' ? 'away' : 'online', message: '', icon: '' }]))
const TEAM = ['sanne', 'yusuf', 'iris', 'petra', 'lotte', 'noor', 'thomas']

/**
 * Mount the widget on a source that answers the eleven users and nine statuses above.
 *
 * @param {object} content The widget content.
 * @return {Promise<object>} The wrapper.
 */
async function widget(content) {
	clearPeoplePages()
	const dataSource = {
		fetchPeople: jest.fn().mockResolvedValue({ users, total: 11, hasMore: false }),
		fetchStatuses: jest.fn().mockResolvedValue(statuses),
	}
	const wrapper = mount(CnPeopleWidget, { propsData: { content: { layout: 'list', showSearch: false, ...content }, dataSource } })
	await flushPromises()
	return wrapper
}

const names = (wrapper) => wrapper.findAll('.cn-people-widget__name').map((n) => n.text())

describe('CnPeopleWidget chosen order', () => {
	it('shows the seven chosen people, in the order given', async () => {
		const wrapper = await widget({ limit: 7, order: TEAM })
		expect(names(wrapper)).toEqual(TEAM)
	})

	it('puts everyone not named after the chosen ones, in the source order', async () => {
		const wrapper = await widget({ order: ['yusuf', 'sanne'] })
		expect(names(wrapper)).toEqual(['yusuf', 'sanne', 'bas', 'esmee', 'iris', 'lotte', 'marco', 'noor', 'petra', 'ruud', 'thomas'])
	})

	it('skips uids that are not loaded and ignores non-strings', async () => {
		const wrapper = await widget({ limit: 3, order: ['nobody', 'noor', 42, '', 'iris'] })
		expect(names(wrapper)).toEqual(['noor', 'iris', 'bas'])
	})

	it('keeps the source order without an order', async () => {
		const wrapper = await widget({ limit: 3 })
		expect(names(wrapper)).toEqual(['bas', 'esmee', 'iris'])
	})

	it('counts presence over everyone loaded, not only the seven shown', async () => {
		const wrapper = await widget({ limit: 7, order: TEAM, presenceSummary: true })
		expect(wrapper.find('[data-testid="cn-people-presence"]').text()).toBe('9 of 11 present')
	})
})
