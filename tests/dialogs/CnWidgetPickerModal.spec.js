/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnWidgetPickerModal: the one add-widget window (hydra change
 * shared-page-editor-kit, board LpChooseWidget).
 */

import { mount } from '@vue/test-utils'
import { h } from 'vue'

const form = { name: 'F', render: () => h('div') }

/**
 * Load the modal with a fresh registry seeded with entries.
 *
 * @param {Record<string, object>} entries type → registry entry.
 * @return {object} The modal component.
 */
function load(entries) {
	let modal
	jest.isolateModules(() => {
		const registry = require('../../src/components/CnWidgetGrid/dashboardWidgetRegistry.js')
		for (const key of Object.keys(registry.dashboardWidgetRegistry)) {
			delete registry.dashboardWidgetRegistry[key]
		}
		for (const [type, entry] of Object.entries(entries)) {
			registry.registerDashboardWidget(type, { renderer: form, defaultContent: {}, ...entry })
		}
		modal = require('../../src/dialogs/CnWidgetPickerModal.vue').default
	})
	return modal
}

const registryEntries = {
	text: { form, displayName: 'Text', icon: 'Text', description: 'A block of text.', defaultSize: { w: 6, h: 2 } },
	map: { form, displayName: 'Map', icon: 'Map', description: 'Records on a kaart.', category: 'data' },
	data: { form, displayName: 'Data', surfaces: ['detail-page'] },
	bare: { form: null, displayName: 'Renderer only' },
}

const appItems = [
	{ type: 'nc-weather', name: 'Weather', category: 'apps', description: 'Today and tomorrow.' },
	{ type: 'nc-admin', name: 'Admin stats', category: 'apps', disabled: true, disabledReason: 'Only for administrators.' },
]

/**
 * @param {object} props Extra props.
 * @return {object} The wrapper.
 */
function mountPicker(props = {}) {
	const Modal = load(registryEntries)
	return mount(Modal, { props: { open: true, pageName: 'My workspace', items: appItems, ...props } })
}

const cards = (wrapper) => wrapper.findAll('[data-testid^="cn-widget-picker-card-"]').map((card) => card.attributes('data-testid').replace('cn-widget-picker-card-', ''))

describe('CnWidgetPickerModal', () => {
	it('lists the registry types for the surface and the app items', () => {
		const wrapper = mountPicker()
		expect(cards(wrapper)).toEqual(['text', 'map', 'nc-weather', 'nc-admin'])
	})

	it('shows All plus each kind with its count', () => {
		const wrapper = mountPicker()
		const kinds = wrapper.findAll('[data-testid^="cn-widget-picker-kind-"]').map((kind) => kind.attributes('data-testid'))
		expect(kinds).toEqual(['cn-widget-picker-kind-all', 'cn-widget-picker-kind-widgets', 'cn-widget-picker-kind-data', 'cn-widget-picker-kind-apps'])
		expect(wrapper.find('[data-testid="cn-widget-picker-kind-apps"]').text()).toContain('2')
		expect(wrapper.find('[data-testid="cn-widget-picker-kind-all"]').text()).toContain('4')
	})

	it('narrows the cards and the counts with the search', async () => {
		const wrapper = mountPicker()
		wrapper.vm.query = 'kaart'
		await wrapper.vm.$nextTick()
		expect(cards(wrapper)).toEqual(['map'])
		expect(wrapper.find('[data-testid="cn-widget-picker-kind-all"]').text()).toContain('1')
		expect(wrapper.find('[data-testid="cn-widget-picker-kind-apps"]').text()).toContain('0')
	})

	it('reports the search text, so a host can start a request form from it', async () => {
		const wrapper = mountPicker()
		wrapper.vm.query = 'agenda'
		await wrapper.vm.$nextTick()
		expect(wrapper.emitted('search')).toEqual([['agenda']])
	})

	it('forgets the choice once the card is placed', async () => {
		const wrapper = mountPicker()
		await wrapper.find('[data-testid="cn-widget-picker-card-text"]').trigger('click')
		await wrapper.find('[data-testid="cn-widget-picker-add"]').trigger('click')
		expect(wrapper.emitted('select')).toHaveLength(1)
		expect(wrapper.find('[data-testid="cn-widget-picker-add"]').attributes('disabled')).toBeDefined()
	})

	it('matches an item\'s keywords and reads out the hit count', async () => {
		const wrapper = mountPicker({ items: [{ type: 'nl-hero', name: 'Hero', category: 'site', keywords: ['nlds', 'banner'] }] })
		expect(wrapper.find('[data-testid="cn-widget-picker-hits"]').exists()).toBe(false)
		wrapper.vm.query = 'banner'
		await wrapper.vm.$nextTick()
		expect(cards(wrapper)).toEqual(['nl-hero'])
		const hits = wrapper.find('[data-testid="cn-widget-picker-hits"]')
		expect(hits.attributes('role')).toBe('status')
		expect(hits.text()).toContain('1')
	})

	it('filters on the chosen kind', async () => {
		const wrapper = mountPicker()
		await wrapper.find('[data-testid="cn-widget-picker-kind-apps"]').trigger('click')
		expect(cards(wrapper)).toEqual(['nc-weather', 'nc-admin'])
	})

	it('places a chosen card with Add widget, its default size filled in', async () => {
		const wrapper = mountPicker()
		const add = () => wrapper.find('[data-testid="cn-widget-picker-add"]')
		expect(add().attributes('disabled')).toBeDefined()
		await wrapper.find('[data-testid="cn-widget-picker-card-text"]').trigger('click')
		await add().trigger('click')
		const [item] = wrapper.emitted('select')[0]
		expect(item).toMatchObject({ type: 'text', name: 'Text', defaultSize: { w: 6, h: 2 } })
	})

	it('places at once on a double click, with the default size when none is declared', async () => {
		const wrapper = mountPicker()
		await wrapper.find('[data-testid="cn-widget-picker-card-nc-weather"]').trigger('dblclick')
		expect(wrapper.emitted('select')[0][0]).toMatchObject({ type: 'nc-weather', defaultSize: { w: 4, h: 3 } })
	})

	it('never places a greyed card, and shows its reason', async () => {
		const wrapper = mountPicker()
		const card = wrapper.find('[data-testid="cn-widget-picker-card-nc-admin"]')
		expect(card.attributes('aria-disabled')).toBe('true')
		expect(card.text()).toContain('Only for administrators.')
		await card.trigger('dblclick')
		expect(wrapper.emitted('select')).toBeUndefined()
	})

	it('greys a whole kind the host disables, with its reason', async () => {
		const wrapper = mountPicker({
			kinds: [
				{ id: 'widgets', label: 'Launchpad' },
				{ id: 'apps', label: 'Other apps', disabled: true, disabledReason: 'Your role cannot add these.' },
			],
		})
		await wrapper.find('[data-testid="cn-widget-picker-kind-apps"]').trigger('click')
		expect(wrapper.find('[data-testid="cn-widget-picker-kind-reason"]').text()).toBe('Your role cannot add these.')
		await wrapper.find('[data-testid="cn-widget-picker-card-nc-weather"]').trigger('dblclick')
		expect(wrapper.emitted('select')).toBeUndefined()
	})

	it('can show only the app items', () => {
		const wrapper = mountPicker({ includeRegistry: false })
		expect(cards(wrapper)).toEqual(['nc-weather', 'nc-admin'])
	})

	it('closes on Cancel', async () => {
		const wrapper = mountPicker()
		await wrapper.find('[data-testid="cn-widget-picker-cancel"]').trigger('click')
		expect(wrapper.emitted('close')).toHaveLength(1)
	})
})

describe('CnWidgetPickerModal for a host with more', () => {
	it('files cards under the host sections, with heading and hint', () => {
		const Modal = load(registryEntries)
		const wrapper = mount(Modal, {
			props: {
				open: true,
				includeRegistry: false,
				items: [
					{ type: 'a', name: 'A', category: 'widgets', section: 'own' },
					{ type: 'b', name: 'B', category: 'widgets', section: 'apps' },
					{ type: 'c', name: 'C', category: 'widgets' },
				],
				sections: [
					{ id: 'own', label: 'Launchpad', hint: 'Made for dashboards.' },
					{ id: 'apps', label: 'From other apps' },
					{ id: 'empty', label: 'Nothing here' },
				],
			},
		})
		const sections = wrapper.findAll('[data-testid^="cn-widget-picker-section-"]')
		expect(sections.map((section) => section.attributes('data-testid'))).toEqual(['cn-widget-picker-section-own', 'cn-widget-picker-section-apps', 'cn-widget-picker-section-other'])
		expect(sections[0].text()).toContain('Made for dashboards.')
		expect(sections[2].text()).toContain('C')
	})

	it('shows the detail slot instead of the cards and the footer', () => {
		const Modal = load(registryEntries)
		const wrapper = mount(Modal, {
			props: { open: true, detail: true },
			slots: { detail: '<form data-testid="tile-form">tile</form>' },
		})
		expect(wrapper.find('[data-testid="tile-form"]').exists()).toBe(true)
		expect(wrapper.find('[data-testid="cn-widget-picker-card-text"]').exists()).toBe(false)
		expect(wrapper.find('[data-testid="cn-widget-picker-add"]').exists()).toBe(false)
	})

	it('hands Enter to the host when it offers spots first', async () => {
		const Modal = load(registryEntries)
		const wrapper = mount(Modal, { props: { open: true, placeOnEnter: false } })
		await wrapper.find('[data-testid="cn-widget-picker-card-text"]').trigger('keydown', { key: 'Enter' })
		expect(wrapper.emitted('enter')[0][0]).toMatchObject({ type: 'text' })
		expect(wrapper.emitted('select')).toBeUndefined()
	})

	it('lets a card be dragged only when the host asks', async () => {
		const Modal = load(registryEntries)
		const wrapper = mount(Modal, { props: { open: true, draggable: true } })
		const card = wrapper.find('[data-testid="cn-widget-picker-card-text"]')
		expect(card.attributes('draggable')).toBe('true')
		await card.trigger('dragstart')
		expect(wrapper.emitted('dragstart')[0][0]).toMatchObject({ type: 'text' })
	})

	it('draws a host preview and the card testid the host names', () => {
		const Modal = load(registryEntries)
		const wrapper = mount(Modal, {
			props: { open: true, includeRegistry: false, items: [{ type: 'tile', name: 'Talk', category: 'tiles', testid: 'widget-picker-card-talk', iconUrl: '/talk.svg' }] },
			slots: { 'card-preview': '<div class="mini">mini</div>' },
		})
		const card = wrapper.find('[data-testid="widget-picker-card-talk"]')
		expect(card.find('.mini').exists()).toBe(true)
		expect(card.find('img').attributes('src')).toBe('/talk.svg')
	})
})

describe('CnWidgetPickerModal extras', () => {
	it('draws a card badge and the after-cards slot', () => {
		const Modal = load(registryEntries)
		const wrapper = mount(Modal, {
			props: { open: true, includeRegistry: false, items: [{ type: 'old', name: 'Old', category: 'widgets', badge: 'Older widget type' }] },
			slots: { 'after-cards': '<button data-testid="ask-it">Can\'t find your app?</button>' },
		})
		expect(wrapper.find('[data-testid="cn-widget-picker-card-badge"]').text()).toBe('Older widget type')
		expect(wrapper.find('[data-testid="ask-it"]').exists()).toBe(true)
	})
})

describe('CnWidgetPickerModal as a panel', () => {
	it('is a labelled region with no dialog, so the page stays reachable', () => {
		const wrapper = mountPicker({ panel: true })
		const root = wrapper.find('[data-testid="cn-widget-picker"]')
		expect(root.element.tagName).toBe('ASIDE')
		expect(root.attributes('role')).toBe('region')
		expect(root.attributes('aria-label')).toBe('Add widget')
		expect(wrapper.findComponent({ name: 'CnDialog' }).exists()).toBe(false)
		expect(wrapper.text()).toContain('My workspace')
		expect(cards(wrapper)).toEqual(['text', 'map', 'nc-weather', 'nc-admin'])
	})

	it('closes on Escape and on Close', async () => {
		const wrapper = mountPicker({ panel: true })
		await wrapper.find('[data-testid="cn-widget-picker"]').trigger('keydown', { key: 'Escape' })
		await wrapper.find('[data-testid="cn-widget-picker-close"]').trigger('click')
		expect(wrapper.emitted('close')).toHaveLength(2)
	})

	it('places a card on a click with placeOnClick, never a greyed one', async () => {
		const wrapper = mountPicker({ panel: true, placeOnClick: true })
		expect(wrapper.find('[data-testid="cn-widget-picker-add"]').exists()).toBe(false)
		await wrapper.find('[data-testid="cn-widget-picker-card-map"]').trigger('click')
		await wrapper.find('[data-testid="cn-widget-picker-card-nc-admin"]').trigger('click')
		expect(wrapper.emitted('select').map(([item]) => item.type)).toEqual(['map'])
	})

	it('keeps Add widget in the panel without placeOnClick', async () => {
		const wrapper = mountPicker({ panel: true })
		await wrapper.find('[data-testid="cn-widget-picker-card-map"]').trigger('click')
		expect(wrapper.emitted('select')).toBeUndefined()
		await wrapper.find('[data-testid="cn-widget-picker-add"]').trigger('click')
		expect(wrapper.emitted('select')[0][0].type).toBe('map')
	})
})
