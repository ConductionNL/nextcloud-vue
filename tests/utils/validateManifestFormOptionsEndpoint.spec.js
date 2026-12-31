/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A form field that reads its choices from an app endpoint names an `/apps/`
 * path, and its option keys are strings.
 *
 * @spec openspec/changes/form-field-options-from-endpoint/specs/manifest-form-page-type/spec.md
 */
import { validateManifest } from '../../src/utils/validateManifest.js'

const V2_SCHEMA_URL = 'https://raw.githubusercontent.com/ConductionNL/nextcloud-vue/main/src/schemas/app-manifest-v2.schema.json'

/**
 * A v2 manifest with one form page holding `field`.
 *
 * @param {object} field The choice field over the defaults.
 * @return {object} The manifest.
 */
function manifestWithField(field) {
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
					submitEndpoint: '/apps/hermiq/api/guardrail-policies',
					fields: [{ key: 'organisation', label: 'Organisation', type: 'enum', ...field }],
				},
			},
		],
	}
}

describe('form field optionsEndpoint validation', () => {
	it('accepts an /apps/ endpoint with string keys', () => {
		const result = validateManifest(manifestWithField({
			optionsEndpoint: '/apps/hermiq/api/guardrail-policies/organisations',
			optionsPath: 'organisations',
			optionValue: 'id',
			optionLabel: 'label',
		}))
		expect(result.errors).toEqual([])
		expect(result.valid).toBe(true)
	})

	it('refuses an optionsEndpoint that is not an /apps/ path', () => {
		const result = validateManifest(manifestWithField({ optionsEndpoint: 'https://example.org/orgs' }))
		expect(result.valid).toBe(false)
		expect(result.errors.join('\n')).toContain('/fields/0/optionsEndpoint: must be an /apps/ path')
	})

	it('refuses option keys that are not strings', () => {
		const result = validateManifest(manifestWithField({ optionsEndpoint: '/apps/demo/api/choices', optionValue: 3 }))
		expect(result.valid).toBe(false)
		expect(result.errors.join('\n')).toContain('/fields/0/optionValue: must be a string')
	})
})
