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
