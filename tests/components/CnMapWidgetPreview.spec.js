/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The map widgets in a widget picker's miniature (shared-widget-gallery
 * task 1.3): a still frame with content.samplePins, no Leaflet, tile,
 * marker or object read.
 */
import axios from '@nextcloud/axios'
import { flushPromises, mount } from '@vue/test-utils'
import CnMapPreviewFrame from '../../src/components/CnMapWidget/CnMapPreviewFrame.vue'
import CnMapWidget from '../../src/components/CnMapWidget/CnMapWidget.vue'
import CnObjectGeoWidget from '../../src/components/CnObjectGeoWidget/CnObjectGeoWidget.vue'

const samplePins = [{ x: 0.3, y: 0.4 }, { x: 0.8, y: 0.5 }]

describe('map widget previews', () => {
	let realFetch
	beforeEach(() => {
		realFetch = global.fetch
		global.fetch = jest.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve({}) }))
	})
	afterEach(() => {
		global.fetch = realFetch
		jest.restoreAllMocks()
	})

	it('CnMapWidget draws the still frame with the sample pins and loads nothing', async () => {
		const get = jest.spyOn(axios, 'get').mockResolvedValue({ data: {} })
		const wrapper = mount(CnMapWidget, {
			props: { preview: true, markers: { register: 'r', schema: 's' }, content: { samplePins } },
		})
		await flushPromises()
		expect(get).not.toHaveBeenCalled()
		expect(global.fetch).not.toHaveBeenCalled()
		expect(wrapper.attributes('data-testid')).toBe('cn-map-widget-preview')
		expect(wrapper.findAll('.cn-map-preview-frame__pin')).toHaveLength(2)
		expect(wrapper.find('.cn-map-widget').exists()).toBe(false)
		expect(wrapper.vm.L).toBeFalsy()
	})

	it('CnObjectGeoWidget draws the still frame instead of its card and map', async () => {
		const wrapper = mount(CnObjectGeoWidget, {
			props: { preview: true, register: 'r', schema: 's', objectId: 'abc', content: { samplePins: [{ x: 0.5, y: 0.5 }] } },
		})
		await flushPromises()
		expect(global.fetch).not.toHaveBeenCalled()
		expect(wrapper.attributes('data-testid')).toBe('cn-object-geo-widget-preview')
		expect(wrapper.findAll('.cn-map-preview-frame__pin')).toHaveLength(1)
		expect(wrapper.findComponent(CnMapWidget).exists()).toBe(false)
	})

	it('the frame places pins by fraction and leaves out a pin outside it', () => {
		const wrapper = mount(CnMapPreviewFrame, { props: { pins: [{ x: 0.25, y: 0.5 }, { x: 1.5, y: 0.2 }, null] } })
		const pins = wrapper.findAll('.cn-map-preview-frame__pin')
		expect(pins).toHaveLength(1)
		expect(pins[0].attributes('style')).toContain('left: 25%')
		expect(pins[0].attributes('style')).toContain('top: 50%')
	})
})
