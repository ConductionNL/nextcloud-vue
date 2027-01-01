/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * @spec openspec/changes/form-page-field-logic/specs/manifest-form-logic/spec.md#requirement-a-consent-field-gates-the-submit
 */
import { validateManifest } from '../../src/utils/validateManifest.js'

const V2_SCHEMA_URL = 'https://raw.githubusercontent.com/ConductionNL/nextcloud-vue/main/src/schemas/app-manifest-v2.schema.json'

/**
 * A v2 manifest with one form page over the given fields and config.
 *
 * @param {Array<object>} fields The form's fields.
 * @param {object} extraConfig More page config.
 * @return {object}
 */
function manifestWithForm(fields, extraConfig = {}) {
	return {
		$schema: V2_SCHEMA_URL,
		version: '2.5.0',
		menu: [{ id: 'Form', label: 'Form', route: 'Form', order: 10 }],
		pages: [{
			id: 'Form',
			route: '/form',
			type: 'form',
			title: 'Form',
			config: { fields, submitHandler: 'onSubmit', mode: 'create', ...extraConfig },
		}],
	}
}

describe('form field logic keys', () => {
	it('accepts a boolean gate, defaultFrom and onConflict', () => {
		const result = validateManifest(manifestWithForm([
			{ key: 'number', type: 'string', defaultFrom: '/api/next-number' },
			{ key: 'consent', type: 'boolean', gate: true, gateMessage: 'Accept first' },
		], { onConflict: 'confirm-override' }))
		expect(result.errors).toEqual([])
		expect(result.valid).toBe(true)
	})

	it('refuses a gate on a field that is not a tick box', () => {
		const result = validateManifest(manifestWithForm([{ key: 'name', type: 'string', gate: true }]))
		expect(result.valid).toBe(false)
		expect(result.errors.join('\n')).toContain('fields[0]/gate')
	})

	it('refuses an empty defaultFrom', () => {
		const result = validateManifest(manifestWithForm([{ key: 'n', type: 'string', defaultFrom: '' }]))
		expect(result.valid).toBe(false)
	})
})
