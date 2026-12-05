/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Form pages accept `signature`, `audio` and `location` fields; a settings
 * page does not, and the per-type options are checked with the field's path.
 *
 * @spec openspec/changes/form-signature-audio-location-fields/specs/manifest-form-logic/spec.md#requirement-form-pages-accept-signature-audio-and-location-fields
 */

import { validateManifest, validateManifestV2 } from '../../src/utils/validateManifest.js'

const V2_SCHEMA_URL = 'https://raw.githubusercontent.com/ConductionNL/nextcloud-vue/main/src/schemas/app-manifest-v2.schema.json'

/**
 * A v2 manifest with one form page "Opleveringsrapport" holding the fields.
 *
 * @param {Array} fields The form's fields.
 * @return {object} The manifest.
 */
function formManifest(fields) {
	return {
		$schema: V2_SCHEMA_URL,
		version: '1.0.0',
		menu: [],
		pages: [{
			id: 'oplevering',
			route: '/oplevering',
			type: 'form',
			title: 'Opleveringsrapport',
			config: { fields, submitHandler: 'saveReport' },
		}],
	}
}

/**
 * A v2 manifest with one settings page holding the fields.
 *
 * @param {Array} fields The section's fields.
 * @return {object} The manifest.
 */
function settingsManifest(fields) {
	return {
		$schema: V2_SCHEMA_URL,
		version: '1.0.0',
		menu: [],
		pages: [{
			id: 'settings',
			route: '/settings',
			type: 'settings',
			title: 'Settings',
			config: { sections: [{ title: 'General', fields }] },
		}],
	}
}

const signature = { key: 'handtekening', label: 'Handtekening', type: 'signature', allowDrawn: true, allowTyped: false }
const audio = { key: 'toelichting', label: 'Toelichting', type: 'audio', maxSeconds: 30 }
const location = { key: 'positie', label: 'Positie', type: 'location', latField: 'lat', lngField: 'lng', accuracyField: 'nauwkeurigheid' }

/**
 * The errors of a manifest that name the given path fragment.
 *
 * @param {object} result A validator result.
 * @param {string} fragment Part of a path.
 * @return {string[]} The matching errors.
 */
function errorsAt(result, fragment) {
	return result.errors.filter((e) => e.includes(fragment))
}

describe('device fields on form pages', () => {
	it('accepts a signature, an audio and a location field on a form page', () => {
		const result = validateManifestV2(formManifest([signature, audio, location]))
		expect(result.errors).toEqual([])
		expect(result.valid).toBe(true)
	})

	it('accepts them through the version-dispatching validator too', () => {
		expect(validateManifest(formManifest([signature, audio, location])).valid).toBe(true)
	})

	it.each([['signature', signature], ['audio', audio], ['location', location]])('rejects a %s field on a settings page', (type, field) => {
		const result = validateManifestV2(settingsManifest([field]))
		expect(result.valid).toBe(false)
		expect(errorsAt(result, '/fields/0/type').length).toBeGreaterThan(0)
	})

	it('refuses a signature with no mode, naming the field', () => {
		const result = validateManifestV2(formManifest([{ ...signature, allowDrawn: false, allowTyped: false }]))
		expect(result.valid).toBe(false)
		expect(errorsAt(result, '/fields/0')).toEqual(expect.arrayContaining([expect.stringContaining('must allow drawing or typing')]))
	})

	it('refuses a location field without lngField, naming the path', () => {
		const { lngField, ...noLng } = location
		const result = validateManifestV2(formManifest([noLng]))
		expect(lngField).toBe('lng')
		expect(result.valid).toBe(false)
		expect(errorsAt(result, '/fields/0/lngField').length).toBeGreaterThan(0)
	})

	it.each([4, 121, 12.5, '30'])('refuses maxSeconds %p on an audio field', (maxSeconds) => {
		const result = validateManifestV2(formManifest([{ ...audio, maxSeconds }]))
		expect(result.valid).toBe(false)
		expect(errorsAt(result, '/fields/0/maxSeconds').length).toBeGreaterThan(0)
	})

	it('refuses a non-boolean signature mode', () => {
		const result = validateManifestV2(formManifest([{ ...signature, allowTyped: 'yes' }]))
		expect(result.valid).toBe(false)
		expect(errorsAt(result, '/fields/0/allowTyped').length).toBeGreaterThan(0)
	})
	it('accepts a scan field with formats on a form page and refuses an unknown format', () => {
		const scan = { key: 'serienummer', label: 'Serienummer', type: 'scan', formats: ['code128', 'ean13'] }
		expect(validateManifestV2(formManifest([scan])).valid).toBe(true)
		const bad = validateManifestV2(formManifest([{ ...scan, formats: ['pdf417'] }]))
		expect(bad.valid).toBe(false)
		expect(errorsAt(bad, '/fields/0/formats').length).toBeGreaterThan(0)
	})
})
