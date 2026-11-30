/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnMenuWidgetForm's row editor (launchpad menu-widget REQ-MENU-009, board
 * LpMenuWidgetInstellen): one row per item at every level, keyboard moves
 * with the announced sentence, the three-level guard, groups per item and
 * the Appearance part.
 */

import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import CnMenuWidgetForm from '@/components/CnMenuWidgetForm/CnMenuWidgetForm.vue'

jest.mock('@/utils/groupAutocomplete.js', () => ({
	searchNextcloudGroups: jest.fn(async () => [{ id: 'team-informatie', label: 'Team informatie' }]),
	groupDisplayName: jest.fn((gid) => (gid === 'kcc' ? 'KCC' : '')),
}))

/**
 * Nine items on three levels, as the scenario "Config section controls all fields".
 *
 * @return {object[]} the items.
 */
function nineItems() {
	const leaf = (id) => ({ id, label: id.toUpperCase(), url: `/${id}`, children: [] })
	return [
		{ id: 'a', label: 'A', url: '', children: [{ id: 'a1', label: 'A1', url: '', children: [leaf('a1a'), leaf('a1b')] }, leaf('a2')] },
		{ id: 'b', label: 'B', url: '', groupVisibility: ['kcc'], children: [leaf('b1'), leaf('b2')] },
		leaf('c'),
	]
}

/**
 * The last emitted content.
 *
 * @param {object} wrapper the mounted form.
 * @return {object} the content.
 */
function lastContent(wrapper) {
	const events = wrapper.emitted('update:content')
	return events[events.length - 1][0]
}

/**
 * Press Alt with a key on a row.
 *
 * @param {object} wrapper the mounted form.
 * @param {string} id the row's item id.
 * @param {string} key the key.
 * @return {Promise<void>}
 */
async function altKey(wrapper, id, key) {
	await wrapper.find(`[data-testid="cn-menu-form-row-${id}"]`).trigger('keydown', { key, altKey: true })
	await nextTick()
}

describe('CnMenuWidgetForm row editor', () => {
	it('shows Content with the title and nine rows at their level, and Appearance with three style cards', () => {
		const wrapper = mount(CnMenuWidgetForm, { propsData: { value: { title: 'Menu', items: nineItems() } } })
		const rows = wrapper.findAll('[role="treeitem"]')
		expect(rows.length).toBe(9)
		expect(rows.map((row) => row.attributes('aria-level'))).toEqual(['1', '2', '3', '3', '2', '1', '2', '2', '1'])
		expect(rows.at(2).attributes('style')).toContain('padding-inline-start: 56px')
		expect(wrapper.find('[data-testid="cn-menu-form-title"]').exists()).toBe(true)
		expect(wrapper.find('[data-testid="cn-menu-form-style-tree"]').exists()).toBe(true)
		expect(wrapper.find('[data-testid="cn-menu-form-style-dropdown"]').exists()).toBe(true)
		expect(wrapper.find('[data-testid="cn-menu-form-style-megamenu"]').exists()).toBe(true)
		expect(wrapper.find('[data-testid="cn-menu-form-show-icons"]').exists()).toBe(true)
		expect(wrapper.find('[data-testid="cn-menu-form-expanded"]').exists()).toBe(true)
		expect(rows.at(0).find('input[placeholder="Address, empty for a heading"]').exists()).toBe(true)
	})

	it('nests B under A with Alt+ArrowRight, announces it, and lifts it back with Alt+ArrowLeft', async () => {
		const wrapper = mount(CnMenuWidgetForm, { propsData: { value: { items: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }] } } })
		await altKey(wrapper, 'b', 'ArrowRight')
		expect(lastContent(wrapper).items.map((item) => item.id)).toEqual(['a'])
		expect(lastContent(wrapper).items[0].children.map((item) => item.id)).toEqual(['b'])
		expect(wrapper.find('[data-testid="cn-menu-form-announcement"]').text()).toBe('Moved to position 1 of 1 under A')

		await altKey(wrapper, 'b', 'ArrowLeft')
		expect(lastContent(wrapper).items.map((item) => item.id)).toEqual(['a', 'b'])
	})

	it('reorders with Alt+ArrowUp and Alt+ArrowDown, and ignores arrows without Alt', async () => {
		const wrapper = mount(CnMenuWidgetForm, { propsData: { value: { items: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }] } } })
		await altKey(wrapper, 'b', 'ArrowUp')
		expect(lastContent(wrapper).items.map((item) => item.id)).toEqual(['b', 'a'])
		await wrapper.find('[data-testid="cn-menu-form-row-b"]').trigger('keydown', { key: 'ArrowDown' })
		expect(lastContent(wrapper).items.map((item) => item.id)).toEqual(['b', 'a'])
	})

	it('refuses a fourth level and says why', async () => {
		const wrapper = mount(CnMenuWidgetForm, { propsData: { value: { items: nineItems() } } })
		expect(wrapper.vm.limits({ path: [0, 0, 0] })).toEqual({ levelDown: false, addBelow: false })
		await altKey(wrapper, 'a1b', 'ArrowRight')
		expect(wrapper.find('[data-testid="cn-menu-form-depth-hint"]').text()).toBe('Three levels is the maximum')
		expect(wrapper.emitted('update:content')).toBeUndefined()
	})

	it('drags A below B', async () => {
		const wrapper = mount(CnMenuWidgetForm, { propsData: { value: { items: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }] } } })
		wrapper.vm.onDragStart({ path: [0], item: { id: 'a' } }, null)
		wrapper.vm.onDrop({ path: [1] }, { clientX: 0, currentTarget: { getBoundingClientRect: () => ({ left: 0, width: 400 }) } })
		expect(lastContent(wrapper).items.map((item) => item.id)).toEqual(['b', 'a'])
	})

	it('stores the picked groups per item, and none picked as everyone', () => {
		const wrapper = mount(CnMenuWidgetForm, { propsData: { value: { items: nineItems() } } })
		const woo = { path: [2] }
		wrapper.vm.onGroupsChange(woo, [{ id: 'team-informatie', label: 'Team informatie' }])
		expect(lastContent(wrapper).items[2].groupVisibility).toEqual(['team-informatie'])
		wrapper.vm.onGroupsChange(woo, [])
		expect(lastContent(wrapper).items[2].groupVisibility).toBeNull()
		expect(wrapper.vm.groupsOf(nineItems()[1])).toEqual([{ id: 'kcc', label: 'KCC' }])
	})

	it('sets Open in new tab per item and keeps the other fields', () => {
		const wrapper = mount(CnMenuWidgetForm, { propsData: { value: { items: nineItems() } } })
		wrapper.vm.onUpdateItem({ path: [1], item: { openInNewTab: true } })
		expect(lastContent(wrapper).items[1]).toMatchObject({ id: 'b', openInNewTab: true, groupVisibility: ['kcc'] })
	})

	it('reads a row\'s groups as one line, names stored ids, and says Everyone when none are picked', async () => {
		const wrapper = mount(CnMenuWidgetForm, { propsData: { value: { items: nineItems() } } })
		await nextTick()
		await nextTick()
		const kcc = nineItems()[1]
		expect(wrapper.vm.groupsSummary(kcc)).toBe('KCC')
		expect(wrapper.vm.groupsSummary({ groupVisibility: ['kcc', 'team-informatie'] })).toBe('KCC, Team informatie')
		expect(wrapper.vm.isFirstGroup(kcc, { id: 'kcc' })).toBe(true)
		expect(wrapper.vm.isFirstGroup({ groupVisibility: ['kcc', 'team-informatie'] }, { id: 'team-informatie' })).toBe(false)
		const rows = wrapper.findAll('[role="treeitem"]')
		expect(rows.at(0).find('.cn-menu-form__groups-everyone').text()).toBe('Everyone')
		expect(rows.at(5).find('.cn-menu-form__groups-everyone').exists()).toBe(false)
	})

	it('takes the title the card had when the menu has none of its own', () => {
		const wrapper = mount(CnMenuWidgetForm, { propsData: { editingWidget: { customTitle: 'Intranetmenu', content: { items: [] } } } })
		expect(wrapper.vm.assembledContent.title).toBe('Intranetmenu')
		const own = mount(CnMenuWidgetForm, { propsData: { editingWidget: { customTitle: 'Intranetmenu', content: { title: 'Organisatiemenu', items: [] } } } })
		expect(own.vm.assembledContent.title).toBe('Organisatiemenu')
	})

	it('hides Show headings open for a bar', async () => {
		const wrapper = mount(CnMenuWidgetForm, { propsData: { value: { style: 'dropdown', items: [] } } })
		expect(wrapper.find('[data-testid="cn-menu-form-expanded"]').exists()).toBe(false)
		wrapper.vm.updateField('style', 'tree')
		await nextTick()
		expect(wrapper.find('[data-testid="cn-menu-form-expanded"]').exists()).toBe(true)
	})
})
