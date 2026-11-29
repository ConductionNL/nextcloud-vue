/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The add-widget dialog offers the page's ready-made widgets
 * (`config.userWidgets[]`) above the type picker and adds a picked one as the
 * page declares it (buildiq-adds-page-presets, REQ-BAPP-001).
 */

import { mount } from '@vue/test-utils'
import { h } from 'vue'

const form = { name: 'FakeForm', props: { editingWidget: { default: null }, value: { default: () => ({}) } }, render: () => h('div'), methods: { validate: () => [] } }

/**
 * Load the modal against a fresh registry holding an `object-list` type.
 *
 * @return {object} the modal component.
 */
function loadModal() {
	let modal
	let registry
	jest.isolateModules(() => {
		registry = require('../../src/components/CnWidgetGrid/dashboardWidgetRegistry.js')
		modal = require('../../src/dialogs/CnAddWidgetModal.vue').default
	})
	registry.registerDashboardWidget('object-list', { renderer: { name: 'R' }, form, defaultContent: {}, displayName: 'Object list' })
	return modal
}

const pageConfig = {
	userWidgets: [
		{
			id: 'cases-you-follow',
			kind: 'object-list',
			label: 'Cases you follow',
			widget: {
				type: 'object-list',
				title: 'Cases you follow',
				icon: 'EyeOutline',
				content: { register: 'dossiq', schema: 'case', filter: { _watching: true } },
			},
		},
		{ id: '', kind: 'object-list', label: 'Nameless' },
	],
}

describe('CnAddWidgetModal ready-made widgets', () => {
	it('offers each identifiable preset by its label', () => {
		const CnAddWidgetModal = loadModal()
		const wrapper = mount(CnAddWidgetModal, { propsData: { show: true, pageConfig } })

		const list = wrapper.find('[data-testid="cn-add-widget-modal-presets"]')
		expect(list.exists()).toBe(true)
		const button = wrapper.find('[data-testid="cn-add-widget-modal-preset-cases-you-follow"]')
		expect(button.text()).toBe('Cases you follow')
		expect(list.text()).not.toContain('Nameless')
	})

	it('adds a picked preset with its type, content, title and icon', async () => {
		const CnAddWidgetModal = loadModal()
		const wrapper = mount(CnAddWidgetModal, { propsData: { show: true, pageConfig } })

		await wrapper.find('[data-testid="cn-add-widget-modal-preset-cases-you-follow"]').trigger('click')

		const [payload] = wrapper.emitted('submit')[0]
		expect(payload).toMatchObject({
			type: 'object-list',
			preset: 'cases-you-follow',
			content: { register: 'dossiq', schema: 'case', filter: { _watching: true } },
			chrome: { customTitle: 'Cases you follow', customIcon: 'EyeOutline' },
		})
	})

	it('copies the content, so two adds share no object with each other or the page', async () => {
		const CnAddWidgetModal = loadModal()
		const wrapper = mount(CnAddWidgetModal, { propsData: { show: true, pageConfig } })

		const button = wrapper.find('[data-testid="cn-add-widget-modal-preset-cases-you-follow"]')
		await button.trigger('click')
		await button.trigger('click')

		const [first, second] = wrapper.emitted('submit').map((args) => args[0])
		expect(first.content).not.toBe(second.content)
		expect(first.content.filter).not.toBe(pageConfig.userWidgets[0].widget.content.filter)
	})

	it('shows no ready-made list without presets, nor while editing a widget', () => {
		const CnAddWidgetModal = loadModal()
		expect(mount(CnAddWidgetModal, { propsData: { show: true } }).find('[data-testid="cn-add-widget-modal-presets"]').exists()).toBe(false)
		expect(mount(CnAddWidgetModal, { propsData: { show: true, pageConfig: {} } }).find('[data-testid="cn-add-widget-modal-presets"]').exists()).toBe(false)

		const editing = mount(CnAddWidgetModal, {
			propsData: { show: true, pageConfig, editingWidget: { id: 'w1', type: 'object-list', content: {} } },
		})
		expect(editing.find('[data-testid="cn-add-widget-modal-presets"]').exists()).toBe(false)
	})
})
