/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The widget dialog says what it is waiting for: a loader while a lazily
 * registered form loads (nextcloud-vue#2812) and, when Save is off because the
 * form is not valid, the reason as text next to Save (nextcloud-vue#3234).
 */

import { flushPromises, mount } from '@vue/test-utils'
import { h } from 'vue'

/**
 * The modal with one registered type, from a fresh registry.
 *
 * @param {object} options How to register the type.
 * @param {string[]} [options.errors] What the form's validate() returns.
 * @param {boolean} [options.lazy] Register the form as a lazy component whose load the test resolves.
 * @return {{Modal: object, resolveForm: Function}} The modal and, for a lazy form, its loader's resolve.
 */
function loadModal({ errors = [], lazy = false, failOnce = false } = {}) {
	let Modal
	let resolveForm = () => {}
	jest.isolateModules(() => {
		const registry = require('../../src/components/CnWidgetGrid/dashboardWidgetRegistry.js')
		const { lazyComponent } = require('../../src/utils/lazyComponent.js')
		Modal = require('../../src/dialogs/CnAddWidgetModal.vue').default
		const form = {
			name: 'F',
			props: ['editingWidget', 'value', 'fileUploadFn', 'calendarsFetcher'],
			render: () => h('div', { class: 'fake-form' }),
			methods: { validate: () => errors },
		}
		let attempts = 0
		const failingLoader = () => (attempts++ === 0 ? Promise.reject(new Error('blocked')) : Promise.resolve({ default: form }))
		registry.registerDashboardWidget('label', {
			renderer: { name: 'R' },
			form: failOnce ? lazyComponent(failingLoader, 'F') : lazy ? lazyComponent(() => new Promise((resolve) => { resolveForm = () => resolve({ default: form }) }), 'F') : form,
			defaultContent: {},
			displayName: 'Label',
			icon: 'Star',
		})
	})
	return { Modal, resolveForm: () => resolveForm() }
}

describe('CnAddWidgetModal states', () => {
	it('shows Loading… in Content while a lazy form loads, and the form once it is there', async () => {
		const { Modal, resolveForm } = loadModal({ lazy: true })
		const wrapper = mount(Modal, { props: { show: true } })
		await flushPromises()
		expect(wrapper.find('[data-testid="cn-add-widget-modal-form-loading"]').exists()).toBe(true)
		expect(wrapper.find('[data-testid="cn-add-widget-modal-form-loading"]').text()).toContain('Loading…')
		expect(wrapper.find('[data-testid="cn-add-widget-modal-save-reason"]').exists()).toBe(false)
		resolveForm()
		await flushPromises()
		expect(wrapper.find('[data-testid="cn-add-widget-modal-form-loading"]').exists()).toBe(false)
		expect(wrapper.find('.fake-form').exists()).toBe(true)
	})

	it('says so when a lazy form fails to load, keeps Save off, and loads it on Try again', async () => {
		const spy = jest.spyOn(console, 'error').mockImplementation(() => {})
		const { Modal } = loadModal({ failOnce: true })
		const wrapper = mount(Modal, { props: { show: true } })
		await flushPromises()
		expect(wrapper.find('[data-testid="cn-add-widget-modal-form-loading"]').exists()).toBe(false)
		expect(wrapper.find('[data-testid="cn-add-widget-modal-form-failed"]').text()).toContain('could not be loaded')
		expect(wrapper.vm.canSubmit).toBe(false)
		await wrapper.find('[data-testid="cn-add-widget-modal-form-retry"]').trigger('click')
		await flushPromises()
		expect(wrapper.find('[data-testid="cn-add-widget-modal-form-failed"]').exists()).toBe(false)
		expect(wrapper.find('.fake-form').exists()).toBe(true)
		spy.mockRestore()
	})

	it('shows no loader for a form that is already there', () => {
		const { Modal } = loadModal()
		const wrapper = mount(Modal, { props: { show: true } })
		expect(wrapper.find('[data-testid="cn-add-widget-modal-form-loading"]').exists()).toBe(false)
	})

	it('shows why Save is off next to it, and ties it to the button', async () => {
		const { Modal } = loadModal({ errors: ['A banner text is required'] })
		const wrapper = mount(Modal, { props: { show: true } })
		await flushPromises()
		const reason = wrapper.find('[data-testid="cn-add-widget-modal-save-reason"]')
		expect(reason.exists()).toBe(true)
		expect(reason.text()).toBe('A banner text is required')
		const save = wrapper.find('[data-testid="add-widget-save"]')
		expect(save.attributes('disabled')).toBeDefined()
		expect(save.attributes('aria-describedby')).toBe(reason.attributes('id'))
	})

	it('shows no reason when the form is valid', async () => {
		const { Modal } = loadModal()
		const wrapper = mount(Modal, { props: { show: true } })
		await flushPromises()
		expect(wrapper.find('[data-testid="cn-add-widget-modal-save-reason"]').exists()).toBe(false)
		expect(wrapper.find('[data-testid="add-widget-save"]').attributes('aria-describedby')).toBeUndefined()
	})
})
