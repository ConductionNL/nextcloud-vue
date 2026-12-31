/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A detail page's `config.lookupField` is a non-empty string
 * (detail-lookup-field, nextcloud-vue#3788).
 */
import { validateManifest } from '../../src/utils/validateManifest.js'

const V2_SCHEMA_URL = 'https://raw.githubusercontent.com/ConductionNL/nextcloud-vue/main/src/schemas/app-manifest-v2.schema.json'

/**
 * A v2 manifest with one detail page.
 *
 * @param {object} config Config keys over register and schema.
 * @return {object} The manifest.
 */
function manifestWithDetail(config) {
	return {
		$schema: V2_SCHEMA_URL,
		version: '2.5.0',
		menu: [{ id: 'Regulations', label: 'Regulations', route: 'RegulationDetail', order: 10 }],
		pages: [
			{
				id: 'RegulationDetail',
				route: '/compliance/regulations/:id',
				type: 'detail',
				title: 'Regulation',
				config: { register: 'compliance', schema: 'regulation', ...config },
			},
		],
	}
}

describe('detail page lookupField', () => {
	it('accepts a property name', () => {
		const result = validateManifest(manifestWithDetail({ lookupField: 'slug' }))
		expect(result.errors).toEqual([])
	})

	it('refuses an empty or non-string value', () => {
		expect(validateManifest(manifestWithDetail({ lookupField: '' })).valid).toBe(false)
		expect(validateManifest(manifestWithDetail({ lookupField: 3 })).valid).toBe(false)
	})

	it('is optional', () => {
		expect(validateManifest(manifestWithDetail({})).valid).toBe(true)
	})
})
