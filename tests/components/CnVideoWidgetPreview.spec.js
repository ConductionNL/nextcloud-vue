/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnVideoWidget in a widget picker's miniature (shared-widget-gallery
 * task 1.3): a still frame with the sample caption, no embed or file.
 */
import { mount } from '@vue/test-utils'
import CnVideoWidget from '../../src/components/CnVideoWidget/CnVideoWidget.vue'

describe('CnVideoWidget preview', () => {
	it('draws a still frame with the sample caption', () => {
		const wrapper = mount(CnVideoWidget, {
			props: { preview: true, content: { sourceType: 'youtube', videoUrl: '', sampleTitle: 'Welcome to the town hall' } },
		})
		expect(wrapper.find('.cn-video-widget__still').exists()).toBe(true)
		expect(wrapper.text()).toContain('Welcome to the town hall')
		expect(wrapper.text()).not.toContain('No video URL configured')
	})

	it('loads no iframe or video even with a source', () => {
		const wrapper = mount(CnVideoWidget, {
			props: { preview: true, content: { sourceType: 'youtube', videoUrl: 'https://www.youtube-nocookie.com/embed/abc' } },
		})
		expect(wrapper.find('iframe').exists()).toBe(false)
		expect(wrapper.find('video').exists()).toBe(false)
	})

	it('still embeds outside preview', () => {
		const wrapper = mount(CnVideoWidget, {
			props: { content: { sourceType: 'youtube', videoUrl: 'https://www.youtube-nocookie.com/embed/abc' } },
		})
		expect(wrapper.find('iframe').exists()).toBe(true)
	})
})
