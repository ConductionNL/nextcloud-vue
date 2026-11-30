/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * @spec openspec/changes/translatable-widget-text-fields/specs/translatable-widget-text-fields/spec.md#requirement-the-widget-window-has-a-language-switch-for-the-texts-req-twt-003
 */
import { mount } from '@vue/test-utils'
import { h } from 'vue'
import CnTranslatableTextField from '../../src/components/CnTranslatableTextField/CnTranslatableTextField.vue'
const registry = require('../../src/components/CnWidgetGrid/dashboardWidgetRegistry.js')
const Modal = require('../../src/dialogs/CnAddWidgetModal.vue').default

const form = {
	name: 'TwtForm',
	props: { editingWidget: { default: null }, value: { default: () => ({}) } },
	emits: ['update:content'],
	data() {
		return { unit: this.editingWidget?.content?.unit ?? '', url: this.editingWidget?.content?.url ?? '' }
	},
	computed: {
		assembledContent() {
			return { unit: this.unit, url: this.url }
		},
	},
	methods: {
		validate: () => [],
	},
	render() {
		return h('div', { class: 'twt-form' }, [h(CnTranslatableTextField, {
			modelValue: this.unit,
			label: 'Unit',
			as: 'textarea',
			'onUpdate:modelValue': (value) => {
				this.unit = value
				this.$emit('update:content', this.assembledContent)
			},
		})])
	},
}

registry.registerDashboardWidget('twt-live', { renderer: { name: 'R' }, form, defaultContent: { unit: '', url: '' }, displayName: 'Live value', icon: 'Star', translatable: ['unit'] })

const editing = { type: 'twt-live', customTitle: { nl: 'Wachttijd KCC', en: 'KCC waiting time' }, content: { unit: 'minuten', url: 'https://example.org' } }
const languages = { primary: 'nl', available: ['nl', 'en'] }

describe('CnAddWidgetModal languages', () => {
	it('draws no switch with one language or without languages', async () => {
		const one = mount(Modal, { props: { show: true, editingWidget: editing, languages: { primary: 'nl', available: ['nl'] } } })
		const none = mount(Modal, { props: { show: true, editingWidget: editing } })
		await one.vm.$nextTick()
		expect(one.find('[data-testid="cn-add-widget-modal-languages"]').exists()).toBe(false)
		expect(none.find('[data-testid="cn-add-widget-modal-languages"]').exists()).toBe(false)
	})

	it('counts the filled texts per language and marks the primary', async () => {
		const wrapper = mount(Modal, { props: { show: true, editingWidget: editing, languages } })
		await wrapper.vm.$nextTick()
		await wrapper.vm.$nextTick()
		const nl = wrapper.find('[data-testid="cn-add-widget-modal-language-nl"]')
		const en = wrapper.find('[data-testid="cn-add-widget-modal-language-en"]')
		expect(nl.attributes('aria-pressed')).toBe('true')
		expect(nl.text()).toContain('primary language')
		expect(en.text()).toContain('1 of 2')
	})

	it('switches with the keyboard and saves only the touched language', async () => {
		const wrapper = mount(Modal, { props: { show: true, editingWidget: editing, languages } })
		await wrapper.vm.$nextTick()
		await wrapper.find('[data-testid="cn-add-widget-modal-language-nl"]').trigger('keydown', { key: 'ArrowRight' })
		expect(wrapper.find('[data-testid="cn-add-widget-modal-language-en"]').attributes('aria-pressed')).toBe('true')
		const unit = wrapper.find('.twt-form textarea')
		expect(unit.element.value).toBe('')
		await unit.setValue('minutes')
		await wrapper.find('[data-testid="add-widget-save"]').trigger('click')
		await wrapper.vm.$nextTick()
		const [payload] = wrapper.emitted('submit').at(-1)
		expect(payload.content).toEqual({ unit: { nl: 'minuten', en: 'minutes' }, url: 'https://example.org' })
		expect(payload.chrome.customTitle).toEqual({ nl: 'Wachttijd KCC', en: 'KCC waiting time' })
	})
})
