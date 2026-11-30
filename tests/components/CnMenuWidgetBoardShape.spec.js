/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnMenuWidget, the board shape of launchpad's menu-widget change
 * (REQ-MENU-001): the content title as heading, openInNewTab links with the
 * external-link icon, and the line that says the menu is filtered per group.
 */

import { mount } from '@vue/test-utils'
import CnMenuWidget from '@/components/CnMenuWidget/CnMenuWidget.vue'
import { menuHasGroupItems, menuItemLinkAttrs } from '@/components/CnMenuWidget/menuActive.js'

/**
 * The tree of the LpMenuWidget board, cut down: a heading with a group,
 * an internal link and one that opens in a new tab.
 *
 * @return {object[]} the items.
 */
function boardItems() {
	return [
		{
			id: 'werk',
			label: 'Werkinstructies',
			groupVisibility: ['kcc'],
			children: [
				{ id: 'kc', label: 'Klantcontact', url: '/apps/launchpad/kc' },
				{ id: 'vng', label: 'VNG', url: 'https://vng.nl', openInNewTab: true },
			],
		},
		{ id: 'intra', label: 'Intranet', url: '/apps/launchpad/intranet', openInNewTab: true },
	]
}

describe('CnMenuWidget board shape', () => {
	it('shows the content title as the heading, the host title first', () => {
		const own = mount(CnMenuWidget, { propsData: { content: { title: 'Organisatiemenu', items: boardItems() } } })
		expect(own.find('[data-testid="cn-menu-widget-title"]').text()).toBe('Organisatiemenu')

		const host = mount(CnMenuWidget, { propsData: { title: 'In deze campagne', content: { title: 'Organisatiemenu', items: boardItems() } } })
		expect(host.find('[data-testid="cn-menu-widget-title"]').text()).toBe('In deze campagne')

		const none = mount(CnMenuWidget, { propsData: { content: { items: boardItems() } } })
		expect(none.find('[data-testid="cn-menu-widget-title"]').exists()).toBe(false)
	})

	it('heads a tree with its title as the card title, and keeps a bar or mega menu title for screen readers', () => {
		const tree = mount(CnMenuWidget, { propsData: { content: { title: 'Organisatiemenu', style: 'tree', items: boardItems() } } })
		const treeHeading = tree.find('[data-testid="cn-menu-widget-title"]')
		expect(treeHeading.classes()).toContain('cn-menu-widget__title--card')
		expect(treeHeading.classes()).not.toContain('cn-menu-widget__title--hidden')

		for (const style of ['dropdown', 'megamenu']) {
			const bar = mount(CnMenuWidget, { propsData: { content: { title: 'Snel naar', style, items: boardItems() } } })
			const heading = bar.find('[data-testid="cn-menu-widget-title"]')
			expect(heading.text()).toBe('Snel naar')
			expect(heading.classes()).toContain('cn-menu-widget__title--hidden')
		}

		const host = mount(CnMenuWidget, { propsData: { title: 'In deze campagne', content: { style: 'dropdown', items: boardItems() } } })
		expect(host.find('[data-testid="cn-menu-widget-title"]').classes()).not.toContain('cn-menu-widget__title--hidden')
	})

	it('draws a chevron on a bar heading that folds out', () => {
		const wrapper = mount(CnMenuWidget, { propsData: { content: { style: 'dropdown', items: boardItems() } } })
		const buttons = wrapper.findAll('.cn-menu-widget__bar-button')
		expect(buttons.at(0).find('.cn-menu-widget__caret').exists()).toBe(true)
		expect(buttons.at(1).find('.cn-menu-widget__caret').exists()).toBe(false)
	})

	it('opens an openInNewTab item in a new tab with the external-link icon, in every style', () => {
		for (const style of ['tree', 'dropdown', 'megamenu']) {
			const wrapper = mount(CnMenuWidget, { propsData: { content: { style, expandedByDefault: true, items: boardItems() } } })
			const link = wrapper.findAll('a').filter((a) => a.text().includes('Intranet')).at(0)
			expect(link.attributes('target')).toBe('_blank')
			expect(link.attributes('rel')).toBe('noopener noreferrer')
			expect(link.find('.cn-menu-widget__new-tab, .cn-menu-tree-node__new-tab').exists()).toBe(true)
		}
	})

	it('keeps an internal link without openInNewTab in the same tab, without the icon', () => {
		const wrapper = mount(CnMenuWidget, { propsData: { content: { style: 'tree', expandedByDefault: true, items: boardItems() } } })
		const link = wrapper.findAll('a').filter((a) => a.text().includes('Klantcontact')).at(0)
		expect(link.attributes('target')).toBeUndefined()
		expect(link.find('.cn-menu-tree-node__new-tab').exists()).toBe(false)
	})

	it('says the reader sees only their groups\' items when the tree has groups', () => {
		const grouped = mount(CnMenuWidget, { propsData: { content: { style: 'tree', items: boardItems() } } })
		expect(grouped.find('[data-testid="cn-menu-widget-groups-line"]').text()).toBe('You only see the items for your groups')

		const plain = mount(CnMenuWidget, { propsData: { content: { style: 'tree', items: [{ id: 'a', label: 'A', url: '/a' }] } } })
		expect(plain.find('[data-testid="cn-menu-widget-groups-line"]').exists()).toBe(false)

		const filtered = mount(CnMenuWidget, { propsData: { content: { style: 'tree', hasGroupItems: true, items: [{ id: 'a', label: 'A', url: '/a' }] } } })
		expect(filtered.find('[data-testid="cn-menu-widget-groups-line"]').exists()).toBe(true)
	})
})

describe('menuActive helpers for the board shape', () => {
	it('menuItemLinkAttrs adds the new tab only for openInNewTab', () => {
		expect(menuItemLinkAttrs({ url: '/x', openInNewTab: true })).toMatchObject({ target: '_blank', rel: 'noopener noreferrer' })
		expect(menuItemLinkAttrs({ url: '/x' }).target).toBeUndefined()
		expect(menuItemLinkAttrs({ url: 'https://example.com' }).target).toBe('_blank')
	})

	it('menuHasGroupItems reads nested groups and the server flag; an empty list is everyone', () => {
		expect(menuHasGroupItems({ items: boardItems() })).toBe(true)
		expect(menuHasGroupItems({ items: [{ label: 'A', groupVisibility: [] }] })).toBe(false)
		expect(menuHasGroupItems({ items: [{ label: 'A', children: [{ label: 'B', groupVisibility: ['x'] }] }] })).toBe(true)
		expect(menuHasGroupItems({ hasGroupItems: true, items: [] })).toBe(true)
		expect(menuHasGroupItems(null)).toBe(false)
	})
})

describe('CnMenuWidgetForm keeps what it does not show', () => {
	it('keeps ids, groups, openInNewTab and other fields when an item is edited', async () => {
		const { default: CnMenuWidgetForm } = await import('@/components/CnMenuWidgetForm/CnMenuWidgetForm.vue')
		const wrapper = mount(CnMenuWidgetForm, { propsData: { value: { title: 'Organisatiemenu', items: boardItems() } } })
		wrapper.vm.onUpdateItem({ path: [0, 1], item: { label: 'VNG website' } })
		const events = wrapper.emitted('update:content')
		const payload = events[events.length - 1][0]
		expect(payload.title).toBe('Organisatiemenu')
		expect(payload.items[0]).toMatchObject({ id: 'werk', groupVisibility: ['kcc'] })
		expect(payload.items[0].children[1]).toMatchObject({ id: 'vng', label: 'VNG website', url: 'https://vng.nl', openInNewTab: true })
		expect(payload.items[1]).toMatchObject({ id: 'intra', openInNewTab: true, groupVisibility: null })
	})

	it('gives an item without an id one, and new items a fresh id each', async () => {
		const { default: CnMenuWidgetForm } = await import('@/components/CnMenuWidgetForm/CnMenuWidgetForm.vue')
		const wrapper = mount(CnMenuWidgetForm, { propsData: { value: { items: [{ label: 'Old' }] } } })
		wrapper.vm.onAddTop()
		wrapper.vm.onAddChild({ path: [0] })
		const events = wrapper.emitted('update:content')
		const items = events[events.length - 1][0].items
		const ids = [items[0].id, items[1].id, items[0].children[0].id]
		ids.forEach((id) => expect(typeof id === 'string' && id !== '').toBe(true))
		expect(new Set(ids).size).toBe(3)
	})

	it('edits the title', async () => {
		const { default: CnMenuWidgetForm } = await import('@/components/CnMenuWidgetForm/CnMenuWidgetForm.vue')
		const wrapper = mount(CnMenuWidgetForm, { propsData: { value: { title: 'Menu', items: [] } } })
		wrapper.vm.updateField('title', 'Teammenu')
		const events = wrapper.emitted('update:content')
		expect(events[events.length - 1][0].title).toBe('Teammenu')
	})
})
