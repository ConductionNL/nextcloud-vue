/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnWidgetMiniature (shared-widget-gallery REQ-SWG-009).
 */

import { flushPromises, mount } from '@vue/test-utils'
import { h } from 'vue'
import CnWidgetMiniature from '../../src/components/CnWidgetMiniature/CnWidgetMiniature.vue'
import { dashboardWidgetRegistry, registerDashboardWidget } from '../../src/components/CnWidgetGrid/dashboardWidgetRegistry.js'

const form = { name: 'F', render: () => h('div') }
const fetchSpy = jest.fn()
const Renderer = {
	name: 'SampleRenderer',
	props: ['content', 'preview', 'placement', 'editMode'],
	created() {
		if (!this.preview) {
			fetchSpy()
		}
	},
	render() {
		return h('p', { 'data-testid': 'drawn' }, this.content.text)
	},
}
const WithProps = {
	name: 'WithProps',
	props: ['content', 'preview', 'placement', 'editMode', 'dataSource'],
	render() {
		return h('p', { 'data-testid': 'with-props' }, (this.dataSource ? this.dataSource.label : 'none') + ':' + this.content.text)
	},
}
const Throwing = {
	name: 'Throwing',
	render() {
		throw new Error('boom')
	},
}

describe('CnWidgetMiniature', () => {
	beforeAll(() => {
		registerDashboardWidget('mini-text', { renderer: Renderer, form, sampleContent: { text: 'Sample' } })
		registerDashboardWidget('mini-bare', { renderer: Renderer, form })
		registerDashboardWidget('mini-throws', { renderer: Throwing, form, sampleContent: { text: 'x' } })
	})

	afterAll(() => {
		delete dashboardWidgetRegistry['mini-text']
		delete dashboardWidgetRegistry['mini-bare']
		delete dashboardWidgetRegistry['mini-throws']
	})

	it('draws the type with its sample content in preview, sends no request, and is inert and hidden', async () => {
		const wrapper = mount(CnWidgetMiniature, { props: { card: { type: 'mini-text', miniature: 'mini-text', icon: 'Text' } } })
		await flushPromises()
		expect(wrapper.find('[data-testid="drawn"]').text()).toBe('Sample')
		expect(fetchSpy).not.toHaveBeenCalled()
		expect(wrapper.find('.cn-widget-miniature').attributes('aria-hidden')).toBe('true')
		expect(wrapper.find('.cn-widget-miniature').attributes('inert')).toBeDefined()
	})

	it('shows the icon without sample content or when the renderer throws', async () => {
		const bare = mount(CnWidgetMiniature, { props: { card: { type: 'mini-bare', miniature: 'mini-bare' } } })
		expect(bare.find('.cn-widget-miniature').attributes('data-state')).toBe('fallback')
		const throws = mount(CnWidgetMiniature, { props: { card: { type: 'mini-throws', miniature: 'mini-throws' } } })
		await flushPromises()
		await throws.vm.$nextTick()
		expect(throws.find('[data-testid="cn-widget-miniature-icon"]').exists()).toBe(true)
	})

	it('draws a host entry in place of the shared one, with the sample props it needs (ignored when content is given)', async () => {
		const entry = { renderer: WithProps, sampleContent: { text: 'Own' } }
		const card = { type: 'mini-text', miniature: 'mini-text' }
		const wrapper = mount(CnWidgetMiniature, { props: { card, entry, sampleProps: { dataSource: { label: 'people' } } } })
		await flushPromises()
		expect(wrapper.find('[data-testid="with-props"]').text()).toBe('people:Own')
		const given = mount(CnWidgetMiniature, { props: { card, entry, content: { text: 'Pack' }, sampleProps: { dataSource: { label: 'people' } } } })
		await flushPromises()
		expect(given.find('[data-testid="with-props"]').text()).toBe('none:Pack')
	})

	it('draws a Nextcloud dashboard widget\'s frame: icon, title and its placeholder', () => {
		const wrapper = mount(CnWidgetMiniature, {
			props: { card: { type: 'nc-widget' }, ncWidget: { iconUrl: '/apps/mail/img/mail.svg', title: 'Important mail' } },
		})
		const frame = wrapper.find('[data-testid="cn-widget-miniature-nc"]')
		expect(frame.exists()).toBe(true)
		expect(frame.find('img').attributes('src')).toBe('/apps/mail/img/mail.svg')
		expect(frame.text()).toContain('Important mail')
		expect(wrapper.find('.cn-widget-miniature').attributes('data-state')).toBe('ready')
		expect(wrapper.find('[data-testid="cn-widget-miniature-icon"]').exists()).toBe(false)
	})

	it('takes a host miniature through the slot', () => {
		const wrapper = mount(CnWidgetMiniature, { props: { card: { type: 'x' } }, slots: { miniature: '<b data-testid="own">own</b>' } })
		expect(wrapper.find('[data-testid="own"]').exists()).toBe(true)
	})
})
