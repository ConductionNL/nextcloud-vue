/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnAddWidgetModal Appearance: every field has its label above its control in
 * one style (#2815), the icon says it is the card's when the type's own form has
 * an icon too (#3226), and the colour field is the shared CnColorField (#3236).
 */

import { mount } from '@vue/test-utils'
import { h } from 'vue'

const fakeForm = {
	name: 'FakeForm',
	props: { editingWidget: { default: null }, value: { default: () => ({}) }, fileUploadFn: { default: null } },
	methods: { validate: () => [] },
	render: () => h('div', { class: 'fake-form' }),
}

/**
 * Load the modal on a fresh registry seeded with the given entries.
 *
 * @param {Record<string, object>} entries type → partial registry entry.
 * @return {object} the modal component.
 */
function loadModal(entries) {
	let Modal
	let registry
	jest.isolateModules(() => {
		registry = require('../../src/components/CnWidgetGrid/dashboardWidgetRegistry.js')
		Modal = require('../../src/dialogs/CnAddWidgetModal.vue').default
	})
	for (const [type, entry] of Object.entries(entries)) {
		registry.registerDashboardWidget(type, { renderer: { name: 'R' }, form: fakeForm, defaultContent: {}, icon: 'Star', ...entry })
	}
	return Modal
}

describe('CnAddWidgetModal Appearance labels', () => {
	it('draws Title, Color and Icon as label-above fields with one label class', () => {
		const Modal = loadModal({ links: { displayName: 'Links' } })
		const wrapper = mount(Modal, { propsData: { show: true, preselectedType: 'links' } })
		for (const id of ['title-field', 'background', 'icon']) {
			const field = wrapper.find(`[data-testid="cn-add-widget-modal-${id}"]`)
			expect(field.classes()).toContain('cn-add-widget-modal__chrome-field')
			expect(field.element.firstElementChild.classList.contains('cn-add-widget-modal__chrome-label')).toBe(true)
		}
		const title = wrapper.find('[data-testid="cn-add-widget-modal-title-field"] label')
		expect(title.text()).toBe('Title')
		expect(title.attributes('for')).toBeTruthy()
		expect(wrapper.find('[data-testid="cn-add-widget-modal-background"] .cn-color-field').exists()).toBe(true)
		expect(wrapper.find('[data-testid="cn-add-widget-modal-background"]').text()).toContain('Default')
		expect(wrapper.find('[data-testid="cn-add-widget-modal-icon"] .cn-add-widget-modal__chrome-label').text()).toBe('Icon')
	})

	it('names the icon the card\'s for a type whose form has an icon of its own', () => {
		const Modal = loadModal({ delta: { displayName: 'Comparison / delta', formHasIcon: true } })
		const wrapper = mount(Modal, { propsData: { show: true, preselectedType: 'delta' } })
		expect(wrapper.find('[data-testid="cn-add-widget-modal-icon"] .cn-add-widget-modal__chrome-label').text()).toBe('Card icon')
	})
})
