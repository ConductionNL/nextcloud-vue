/**
 * Tests for the `result` panel of a type='form' page in `mode: "action"`.
 *
 * The v2 schema declares the panel and its closed `type` enum.
 */

import { validateManifest } from '../../src/utils/validateManifest.js'

const V2_SCHEMA_URL = 'https://raw.githubusercontent.com/ConductionNL/nextcloud-vue/main/src/schemas/app-manifest-v2.schema.json'

/**
 * Build a minimal v2 manifest with one form page.
 *
 * @param {object} extraConfig Additional config keys (mode, result).
 * @return {object} Complete v2 manifest.
 */
function manifestWithForm(extraConfig) {
	return {
		$schema: V2_SCHEMA_URL,
		version: '2.5.0',
		menu: [{ id: 'Form', label: 'Form', route: 'Form', order: 10 }],
		pages: [
			{
				id: 'Form',
				route: '/form',
				type: 'form',
				title: 'Form',
				config: {
					fields: [{ key: 'name', type: 'string' }],
					submitEndpoint: '/api/check',
					...extraConfig,
				},
			},
		],
	}
}

describe('validateManifest, form result panel', () => {
	it('accepts each result type on an action form', () => {
		for (const type of ['fields', 'table', 'download']) {
			const { valid, errors } = validateManifest(manifestWithForm({ mode: 'action', result: { type } }))
			expect(errors).toEqual([])
			expect(valid).toBe(true)
		}
	})

	it('refuses an unknown result type', () => {
		const { valid, errors } = validateManifest(manifestWithForm({ mode: 'action', result: { type: 'chart' } }))

		expect(valid).toBe(false)
		expect(errors.join('\n')).toContain('config/result/type: must be equal to one of the allowed values')
	})
})
