/**
 * CnLinksWidget `linkLayout: 'text-card'`: a plain card without icon, the
 * label over its description, an optional badge pill and a chevron.
 */

import { mount } from '@vue/test-utils'
import CnLinksWidget from '@/components/CnLinksWidget/CnLinksWidget.vue'

function render(links, extra = {}) {
	return mount(CnLinksWidget, {
		propsData: { content: { linkLayout: 'text-card', columns: 1, sections: [{ title: 'Werkinstructies', links }], ...extra } },
	})
}

describe('CnLinksWidget text-card layout', () => {
	it('draws the label over the description with a chevron and no icon', () => {
		const wrapper = render([{ label: 'UBO-opgave 2.3', description: 'geldt vanaf 1 december', url: '/apps/files', icon: 'FileDocumentOutline' }])
		const link = wrapper.find('.cn-links-widget__link--text-card')
		expect(link.exists()).toBe(true)
		expect(link.find('.cn-links-widget__icon-wrap').exists()).toBe(false)
		expect(link.find('.cn-links-widget__label').text()).toBe('UBO-opgave 2.3')
		expect(link.find('.cn-links-widget__description').text()).toBe('geldt vanaf 1 december')
		expect(link.find('.cn-links-widget__chevron').exists()).toBe(true)
		expect(link.find('.cn-links-widget__badge').exists()).toBe(false)
	})

	it('draws a badge pill when the link carries one, and no empty description line', () => {
		const wrapper = render([{ label: 'UBO-opgave 2.3', badge: 'nieuw', url: '/apps/files' }])
		expect(wrapper.find('.cn-links-widget__badge').text()).toBe('nieuw')
		expect(wrapper.find('.cn-links-widget__description').exists()).toBe(false)
	})

	it('keeps the card layout as the default', () => {
		const wrapper = render([{ label: 'Files', url: '/apps/files' }], { linkLayout: undefined })
		expect(wrapper.find('.cn-links-widget__link--card').exists()).toBe(true)
		expect(wrapper.find('.cn-links-widget__chevron').exists()).toBe(false)
	})

	it('sizes and colours its label through CSS variables, the link colour and inherited line height by default', () => {
		const css = require('fs').readFileSync(require('path').resolve(__dirname, '../../src/components/CnLinksWidget/CnLinksWidget.vue'), 'utf8')
		expect(css).toMatch(/\.cn-links-widget__link--text-card \.cn-links-widget__text \{[^}]*line-height: var\(--cn-links-widget-text-card-line-height, inherit\);/)
		expect(css).toMatch(/\.cn-links-widget__link--text-card \.cn-links-widget__label \{[^}]*color: var\(--cn-links-widget-text-card-label-color, inherit\);/)
	})

	it('sets the description line height through a CSS variable, 1.4 by default', () => {
		const css = require('fs').readFileSync(require('path').resolve(__dirname, '../../src/components/CnLinksWidget/CnLinksWidget.vue'), 'utf8')
		expect(css).toMatch(/\.cn-links-widget__link--text-card \.cn-links-widget__description \{[^}]*line-height: var\(--cn-links-widget-text-card-description-line-height, 1\.4\);/)
	})
})
