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

	it('is rendered in form mode by the form renderer', () => {
		const r = cnRenderFormField({ field: { key: 'positie', label: 'Positie', type: 'location', latField: 'lat', lngField: 'lng' }, value: undefined, values: {}, onInput: () => {} })
		expect(r.props.coordinates).toBe(true)
	})
})
