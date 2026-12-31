/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A form page that reads its record from an app endpoint declares where it
 * saves it, and its new keys are strings.
 *
 * @spec openspec/changes/form-page-endpoint-record/specs/manifest-form-page-type/spec.md
 */
import { validateManifest } from '../../src/utils/validateManifest.js'

const V2_SCHEMA_URL = 'https://raw.githubusercontent.com/ConductionNL/nextcloud-vue/main/src/schemas/app-manifest-v2.schema.json'

/**
 * A v2 manifest with one form page.
 *
 * @param {object} config The form page config.
 * @return {object} The manifest.
 */
function manifestWithForm(config) {
	return {
		$schema: V2_SCHEMA_URL,
		version: '2.5.0',
		menu: [{ id: 'Policy', label: 'Policy', route: 'Policy', order: 10 }],
		pages: [
			{
				id: 'Policy',
				route: '/policy',
				type: 'form',
				title: 'Policy',
				config: {
					fields: [{ key: 'name', type: 'string' }],
					...config,
				},
			},
		],
	}
}

describe('form page loadEndpoint validation', () => {
	it('accepts a form that loads its record and saves it through submitEndpoint', () => {
		const result = validateManifest(manifestWithForm({
			loadEndpoint: '/apps/demo/api/policies/effective',
			recordPath: 'policy',
			submitEndpoint: '/apps/demo/api/policies/{id}',
			createEndpoint: '/apps/demo/api/policies',
			refusedText: 'Only admins edit the policy.',
		}))
		expect(result.errors).toEqual([])
		expect(result.valid).toBe(true)
	})

	it('refuses a loadEndpoint without a submitEndpoint to save to', () => {
		const result = validateManifest(manifestWithForm({
			loadEndpoint: '/apps/demo/api/policies/effective',
			submitHandler: 'onSubmit',
		}))
		expect(result.valid).toBe(false)
		expect(result.errors.join('\n')).toContain('loadEndpoint')
	})

	it('refuses a key that is not a string', () => {
		const result = validateManifest(manifestWithForm({
			loadEndpoint: '/apps/demo/api/policies/effective',
			recordPath: 3,
			submitEndpoint: '/apps/demo/api/policies/{id}',
		}))
		expect(result.valid).toBe(false)
		expect(result.errors.join('\n')).toContain('recordPath')
	})
})
