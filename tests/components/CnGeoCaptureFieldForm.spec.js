/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A form's location field asks the device only on "Use my position", and
 * always takes a latitude and longitude typed by hand.
 *
 * @spec openspec/changes/form-signature-audio-location-fields/specs/manifest-form-logic/spec.md#requirement-a-location-field-fills-the-latitude-and-longitude-properties
 */
import { flushPromises, mount } from '@vue/test-utils'
import CnGeoCaptureField from '../../src/components/CnGeoCaptureField/CnGeoCaptureField.vue'
import { cnRenderFormField } from '../../src/composables/cnFormFieldRenderer.js'
import { captureLocation } from '../../src/utils/captureLocation.js'

jest.mock('../../src/utils/captureLocation.js', () => ({
	captureLocation: jest.fn(),
}))

// Leaflet does not run in jsdom: the map is a stub that keeps its props.
jest.mock('../../src/components/CnMapWidget/CnMapWidget.vue', () => ({
	name: 'CnMapWidget',
	props: ['center', 'zoom', 'layers', 'markers', 'height', 'autoFit', 'ariaLabel'],
	emits: ['click'],
	template: '<div class="cn-map-stub" />',
}))

describe('CnGeoCaptureField in a form', () => {
	beforeEach(() => {
		captureLocation.mockReset()
	})

	it('does not read the position on mount', async () => {
		mount(CnGeoCaptureField, { props: { coordinates: true } })
		await flushPromises()
		expect(captureLocation).not.toHaveBeenCalled()
	})

	it('reads the position once on Use my position', async () => {
		captureLocation.mockResolvedValue({ lat: 52.0116, lng: 4.3571, accuracy: 12, at: '2026-12-05T10:00:00Z' })
		const w = mount(CnGeoCaptureField, { props: { coordinates: true } })
		await w.find('[data-testid="cn-geo-capture-ask"]').trigger('click')
		await flushPromises()
		expect(captureLocation).toHaveBeenCalledTimes(1)
		expect(w.emitted('update:modelValue')[0][0]).toMatchObject({ lat: 52.0116, lng: 4.3571, accuracy: 12 })
	})

	it('takes a latitude and longitude typed by hand', () => {
		const w = mount(CnGeoCaptureField, { props: { coordinates: true, modelValue: { lat: 52, lng: 4 } } })
		w.findAllComponents({ name: 'NcTextField' }).at(1).vm.$emit('update:modelValue', '4.4777')
		expect(w.emitted('update:modelValue')[0][0]).toMatchObject({ lat: 52, lng: 4.4777, accuracy: null })
	})

	it('keeps the checklist behaviour without the form mode', () => {
		const w = mount(CnGeoCaptureField, { props: {} })
		expect(w.find('[data-testid="cn-geo-capture-ask"]').exists()).toBe(false)
		expect(w.find('[data-testid="cn-geo-capture-retry"]').exists()).toBe(true)
	})

	it('places the pin where the map is clicked', async () => {
		const w = mount(CnGeoCaptureField, { props: { coordinates: true, mapPick: true } })
		await flushPromises()
		w.findComponent({ name: 'CnMapWidget' }).vm.$emit('click', { lat: 52.0116, lng: 4.3571 })
		expect(w.emitted('update:modelValue')[0][0]).toMatchObject({ lat: 52.0116, lng: 4.3571, accuracy: null })
		expect(captureLocation).not.toHaveBeenCalled()
	})

	it('draws the pin at the held place and shows no map without mapPick', async () => {
		const w = mount(CnGeoCaptureField, { props: { coordinates: true, mapPick: true, modelValue: { lat: 52, lng: 4.4 } } })
		await flushPromises()
		const map = w.findComponent({ name: 'CnMapWidget' })
		expect(map.props('center')).toEqual([52, 4.4])
		expect(map.props('markers').features[0].geometry.coordinates).toEqual([4.4, 52])
		expect(mount(CnGeoCaptureField, { props: { coordinates: true } }).findComponent({ name: 'CnMapWidget' }).exists()).toBe(false)
	})

	it('is rendered in form mode by the form renderer', () => {
		const r = cnRenderFormField({ field: { key: 'positie', label: 'Positie', type: 'location', latField: 'lat', lngField: 'lng' }, value: undefined, values: {}, onInput: () => {} })
		expect(r.props.coordinates).toBe(true)
		expect(r.props.mapPick).toBe(true)
		const off = cnRenderFormField({ field: { key: 'p', label: 'P', type: 'location', latField: 'a', lngField: 'b', allowMapPick: false }, value: undefined, values: {}, onInput: () => {} })
		expect(off.props.mapPick).toBe(false)
	})
})
