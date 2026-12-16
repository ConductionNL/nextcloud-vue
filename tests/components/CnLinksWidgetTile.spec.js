/**
 * CnLinksWidget `linkLayout: 'tile'`: a plain card with the icon centred
 * over the label.
 */

import { mount } from '@vue/test-utils'
import { readFileSync } from 'fs'
import { resolve } from 'path'
import CnLinksWidget from '@/components/CnLinksWidget/CnLinksWidget.vue'

function render(links, extra = {}) {
	return mount(CnLinksWidget, {
		propsData: { content: { linkLayout: 'tile', columns: 4, sections: [{ title: 'Snel naar', links }], ...extra } },
	})
}

describe('CnLinksWidget tile layout', () => {
	it('draws the icon and the label in a tile', () => {
		const wrapper = render([{ label: 'Nieuwe zaak', url: '/apps/dossiq', icon: 'M19,13H13V19H11V13H5V11H11V5H13V11H19V13Z' }])
		const link = wrapper.find('.cn-links-widget__link--tile')
		expect(link.exists()).toBe(true)
		expect(wrapper.classes()).toContain('cn-links-widget--tile')
		expect(link.find('.cn-links-widget__icon-wrap').exists()).toBe(true)
		expect(link.find('.cn-links-widget__label').text()).toBe('Nieuwe zaak')
		expect(link.find('.cn-links-widget__chevron').exists()).toBe(false)
	})

	it('keeps the card layout as the default', () => {
		const wrapper = render([{ label: 'Files', url: '/apps/files' }], { linkLayout: undefined })
		expect(wrapper.find('.cn-links-widget__link--card').exists()).toBe(true)
		expect(wrapper.find('.cn-links-widget__link--tile').exists()).toBe(false)
	})

	it('lets a placement align the tile content and colour the label, defaulting to today', () => {
		const css = readFileSync(resolve(__dirname, '../../src/components/CnLinksWidget/CnLinksWidget.vue'), 'utf8')
		expect(css).toMatch(/\.cn-links-widget__link--tile \{[^}]*justify-content: var\(--cn-links-widget-tile-justify, center\);/)
		expect(css).toMatch(/\.cn-links-widget__link--tile \.cn-links-widget__label \{[^}]*color: var\(--cn-links-widget-tile-label-color, inherit\);/)
	})
})
