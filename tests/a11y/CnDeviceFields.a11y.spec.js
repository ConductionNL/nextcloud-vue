/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * Accessibility coverage for the form device fields: a signature (pad,
 * typed, and a stored one with Sign again), a spoken note, and a position
 * in form mode. Axe runs against the real @nextcloud/vue; the map is left
 * out (Leaflet does not run in jsdom and has its own coverage).
 *
 * @spec openspec/changes/form-signature-audio-location-fields/specs/manifest-form-logic/spec.md#requirement-form-pages-accept-signature-audio-and-location-fields
 */

const { expectAccessible } = require('../../src/testing/a11y.js')
const { mountAttached } = require('./support/mountAttached.js')
const CnAudioCapture = require('../../src/components/CnAudioCapture/CnAudioCapture.vue').default
const CnGeoCaptureField = require('../../src/components/CnGeoCaptureField/CnGeoCaptureField.vue').default
const CnSignatureCapture = require('../../src/components/CnSignatureCapture/CnSignatureCapture.vue').default

describe('form device fields: accessibility', () => {
	let wrapper

	afterEach(() => {
		wrapper?.unmount()
	})

	it('a drawn signature pad has no WCAG 2.1 AA violations', async () => {
		wrapper = mountAttached(CnSignatureCapture, { propsData: { allowTyped: false } })
		await expectAccessible(wrapper)
	})

	it('a typed signature has no WCAG 2.1 AA violations', async () => {
		wrapper = mountAttached(CnSignatureCapture, { propsData: { allowDrawn: false } })
		await expectAccessible(wrapper)
	})

	it('a stored signature with Sign again has no WCAG 2.1 AA violations and names its image', async () => {
		wrapper = mountAttached(CnSignatureCapture, { propsData: { value: 'data:image/png;base64,iVBORw0KGgo=', storedAlt: 'Handtekening' } })
		expect(wrapper.find('img').attributes('alt')).toBe('Handtekening')
		await expectAccessible(wrapper)
	})

	it('a spoken note has no WCAG 2.1 AA violations', async () => {
		wrapper = mountAttached(CnAudioCapture, { propsData: { label: 'Toelichting', maxSeconds: 30 } })
		await expectAccessible(wrapper)
	})

	it('a position in form mode has no WCAG 2.1 AA violations and labels both coordinates', async () => {
		wrapper = mountAttached(CnGeoCaptureField, { propsData: { coordinates: true, modelValue: { lat: 52.0116, lng: 4.3571 } } })
		const labels = wrapper.findAll('label').map((l) => l.text())
		expect(labels).toEqual(expect.arrayContaining(['Latitude', 'Longitude']))
		await expectAccessible(wrapper)
	})
})
