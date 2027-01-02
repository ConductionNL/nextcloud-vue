/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A card without an image draws its fallback icon in the image's place; a
 * gallery passes the schema icon through CnCardGrid.
 *
 * @spec openspec/changes/index-page-gallery-view
 */
import { mount, shallowMount } from '@vue/test-utils'
import CnCardGrid from '../../src/components/CnCardGrid/CnCardGrid.vue'
import CnObjectCard from '../../src/components/CnObjectCard/CnObjectCard.vue'

const schema = { title: 'Asset', properties: {}, configuration: { objectImageField: 'cover', objectNameField: 'name' } }

function mountCard(object, imageFallbackIcon) {
	return shallowMount(CnObjectCard, { props: { object, schema, imageFallbackIcon } })
}

describe('CnObjectCard — image fallback icon', () => {
	it('draws the fallback icon when the card has no image', () => {
		const wrapper = mountCard({ id: 'a1', name: 'Bridge' }, 'Bridge')
		const fallback = wrapper.find('[data-testid="cn-object-card-image-fallback"]')
		expect(fallback.exists()).toBe(true)
		expect(fallback.attributes('aria-hidden')).toBe('true')
		expect(fallback.findComponent({ name: 'CnIcon' }).props('name')).toBe('Bridge')
		expect(wrapper.find('img.cn-object-card__image').exists()).toBe(false)
	})

	it('draws the image, not the icon, when the card has one', () => {
		const wrapper = mountCard({ id: 'a1', name: 'Bridge', cover: 'https://example.org/b.png' }, 'Bridge')
		expect(wrapper.find('img.cn-object-card__image').attributes('src')).toBe('https://example.org/b.png')
		expect(wrapper.find('[data-testid="cn-object-card-image-fallback"]').exists()).toBe(false)
	})

	it('draws nothing in the image place without a fallback icon', () => {
		const wrapper = mountCard({ id: 'a1', name: 'Bridge' }, '')
		expect(wrapper.find('[data-testid="cn-object-card-image-fallback"]').exists()).toBe(false)
		expect(wrapper.find('img.cn-object-card__image').exists()).toBe(false)
	})

	it('is handed to every card by CnCardGrid', () => {
		const wrapper = mount(CnCardGrid, {
			props: { objects: [{ id: 'a1', name: 'Bridge' }], schema, imageFallbackIcon: 'Bridge' },
		})
		expect(wrapper.findComponent(CnObjectCard).props('imageFallbackIcon')).toBe('Bridge')
	})
})
