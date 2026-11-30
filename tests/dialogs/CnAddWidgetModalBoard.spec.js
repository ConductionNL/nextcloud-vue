/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnAddWidgetModal follows board LpWidgetInstellen: a kicker above a
 * "Set up widget: <type>" title in both modes, no type select when the host
 * picked the type, one Content and one Appearance section, an optional
 * Preview, Cancel / Save, in the CnDialog shell (close button on the title line).
 *
 * @spec openspec/changes/widget-config-dialog-board/specs/widget-config-dialog-board/spec.md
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
		registry.registerDashboardWidget(type, {
			renderer: { name: 'R' },
			form: fakeForm,
			defaultContent: {},
			icon: 'Star',
			...entry,
		})
	}
	return Modal
}

describe('CnAddWidgetModal board LpWidgetInstellen', () => {
	it('titles the window with the type in create mode and shows the kicker', () => {
		const Modal = loadModal({ livetile: { displayName: 'Live data' } })
		const wrapper = mount(Modal, {
			propsData: { show: true, initialType: 'livetile', typeSelect: false, kicker: 'Managementinformatie' },
		})
		expect(wrapper.find('[data-testid="cn-dialog-title"]').text()).toBe('Set up widget: Live data')
		expect(wrapper.find('[data-testid="cn-dialog-eyebrow"]').text()).toBe('Managementinformatie')
	})

	it('shows no kicker when none is given', () => {
		const Modal = loadModal({ text: { displayName: 'Text' } })
		const wrapper = mount(Modal, { propsData: { show: true, preselectedType: 'text' } })
		expect(wrapper.find('[data-testid="cn-dialog-eyebrow"]').exists()).toBe(false)
	})

	it('uses the same title in edit mode', () => {
		const Modal = loadModal({ image: { displayName: 'Image' } })
		const wrapper = mount(Modal, {
			propsData: { show: true, editingWidget: { type: 'image', content: { url: '/img/x.png' } } },
		})
		expect(wrapper.vm.modalTitle).toBe('Set up widget: Image')
	})

	it('never shows the type select when the host leaves typeSelect off', () => {
		const Modal = loadModal({ label: { displayName: 'Label' }, text: { displayName: 'Text' } })
		const withType = mount(Modal, { propsData: { show: true, initialType: 'text', typeSelect: false } })
		expect(withType.find('[data-testid="widget-type-select"]').exists()).toBe(false)
		expect(withType.vm.state.type).toBe('text')
		const withoutType = mount(Modal, { propsData: { show: true, typeSelect: false } })
		expect(withoutType.find('[data-testid="widget-type-select"]').exists()).toBe(false)
	})

	it('keeps the select as a fallback for hosts without a picker', () => {
		const Modal = loadModal({ label: { displayName: 'Label' } })
		const wrapper = mount(Modal, { propsData: { show: true } })
		expect(wrapper.find('[data-testid="widget-type-select"]').exists()).toBe(true)
	})

	it('shows Content first, then one Appearance section', () => {
		const Modal = loadModal({ text: { displayName: 'Text' } })
		const wrapper = mount(Modal, { propsData: { show: true, preselectedType: 'text' } })
		const sections = wrapper.findAll('section.cn-add-widget-modal__section')
		expect(sections.map((s) => s.attributes('data-testid'))).toEqual([
			'cn-add-widget-modal-content',
			'cn-add-widget-modal-appearance',
		])
		expect(sections[0].find('h3').text()).toBe('Content')
		expect(sections[1].find('h3').text()).toBe('Appearance')
		expect(wrapper.findAll('.cn-add-widget-modal__chrome-title')).toHaveLength(1)
	})

	it('does not repeat a background or icon control the form owns', () => {
		const Modal = loadModal({
			own: { displayName: 'Own', ownsBackground: true, ownsIcon: true },
			plain: { displayName: 'Plain' },
		})
		const own = mount(Modal, { propsData: { show: true, preselectedType: 'own' } })
		expect(own.find('[data-testid="cn-add-widget-modal-background"]').exists()).toBe(false)
		expect(own.find('[data-testid="cn-add-widget-modal-icon"]').exists()).toBe(false)
		const plain = mount(Modal, { propsData: { show: true, preselectedType: 'plain' } })
		expect(plain.find('[data-testid="cn-add-widget-modal-background"]').exists()).toBe(true)
		expect(plain.find('[data-testid="cn-add-widget-modal-icon"]').exists()).toBe(true)
	})

	it('adds no Appearance section when the form owns title, background and icon', () => {
		const Modal = loadModal({ own: { displayName: 'Own', ownsTitle: true, ownsBackground: true, ownsIcon: true } })
		const wrapper = mount(Modal, { propsData: { show: true, preselectedType: 'own' } })
		expect(wrapper.find('[data-testid="cn-add-widget-modal-content"]').exists()).toBe(true)
		expect(wrapper.find('[data-testid="cn-add-widget-modal-appearance"]').exists()).toBe(false)
	})

	it('draws its header through the CnDialog shell, close button in line', () => {
		const Modal = loadModal({ text: { displayName: 'Text' } })
		const wrapper = mount(Modal, { propsData: { show: true, preselectedType: 'text', kicker: 'Werkplek' } })
		const header = wrapper.find('[data-testid="cn-dialog-header"]')
		expect(header.exists()).toBe(true)
		expect(header.find('[data-testid="cn-dialog-title"]').text()).toBe('Set up widget: Text')
		expect(header.find('[data-testid="cn-dialog-close"]').exists()).toBe(true)
	})

	it('closes from the header close button', async () => {
		const Modal = loadModal({ text: { displayName: 'Text' } })
		const wrapper = mount(Modal, { propsData: { show: true, preselectedType: 'text' } })
		await wrapper.find('[data-testid="cn-dialog-header"] [data-testid="cn-dialog-close"]').trigger('click')
		expect(wrapper.emitted('close')).toHaveLength(1)
	})

	it('lays out Appearance as the board draws it: Title, Colour, Icon, then Show title', () => {
		const Modal = loadModal({ text: { displayName: 'Text' } })
		const wrapper = mount(Modal, { propsData: { show: true, preselectedType: 'text' } })
		const grid = wrapper.find('[data-testid="cn-add-widget-modal-appearance"] .cn-add-widget-modal__grid')
		const ids = grid.element.children
		const order = Array.from(ids).map((el) => el.getAttribute('data-testid'))
		expect(order).toEqual([
			'cn-add-widget-modal-title-field',
			'cn-add-widget-modal-background',
			'cn-add-widget-modal-icon',
			'cn-add-widget-modal-show-title',
		])
		expect(wrapper.text()).not.toContain('Custom title')
	})

	it('shows no title controls when the form owns the title', () => {
		const Modal = loadModal({ own: { displayName: 'Own', ownsTitle: true } })
		const wrapper = mount(Modal, { propsData: { show: true, preselectedType: 'own' } })
		expect(wrapper.find('[data-testid="cn-add-widget-modal-title-field"]').exists()).toBe(false)
		expect(wrapper.find('[data-testid="cn-add-widget-modal-show-title"]').exists()).toBe(false)
	})

	it('adds a Preview section after Appearance for a type that sets preview', () => {
		const renderer = {
			name: 'PreviewRenderer',
			props: { content: { type: Object, default: () => ({}) }, preview: { type: Boolean, default: false } },
			render() {
				return h('div', { class: 'preview-renderer', 'data-preview': String(this.preview) })
			},
		}
		const Modal = loadModal({ news: { displayName: 'News', preview: true, renderer } })
		const wrapper = mount(Modal, { propsData: { show: true, preselectedType: 'news' } })
		const sections = wrapper.findAll('section.cn-add-widget-modal__section')
		expect(sections.map((s) => s.attributes('data-testid'))).toEqual([
			'cn-add-widget-modal-content',
			'cn-add-widget-modal-appearance',
			'cn-add-widget-modal-preview',
		])
		expect(sections[2].find('h3').text()).toBe('Preview')
		expect(sections[2].find('.preview-renderer').attributes('data-preview')).toBe('true')
	})

	it('adds no Preview section for a type without preview', () => {
		const Modal = loadModal({ text: { displayName: 'Text' } })
		const wrapper = mount(Modal, { propsData: { show: true, preselectedType: 'text' } })
		expect(wrapper.find('[data-testid="cn-add-widget-modal-preview"]').exists()).toBe(false)
	})

	it('reads Save on the submit button in create and edit mode', () => {
		const Modal = loadModal({ text: { displayName: 'Text' } })
		const create = mount(Modal, { propsData: { show: true, preselectedType: 'text' } })
		expect(create.vm.submitLabel).toBe('Save')
		const edit = mount(Modal, { propsData: { show: true, editingWidget: { type: 'text', content: {} } } })
		expect(edit.vm.submitLabel).toBe('Save')
	})
})
