/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The manifest keys of the built-in bulk edits on an index page.
 *
 * @spec openspec/changes/index-bulk-edit-and-transitions/specs/index-page/spec.md#requirement-a-bulk-act-is-previewed-and-committed-as-one-openregister-job
 */
const { validateManifestV2 } = require('../../src/utils/validateManifest.js')

function manifest(config) {
	return {
		$schema: 'https://raw.githubusercontent.com/ConductionNL/nextcloud-vue/main/src/schemas/app-manifest-v2.schema.json',
		version: '1.0.0',
		menu: [],
		pages: [{ id: 'p', route: '/p', type: 'index', title: 'P', config }],
	}
}

describe('manifest keys bulkEdit and bulkTransitions', () => {
	it('accepts bulkEdit.fields and bulkTransitions on an index page', () => {
		expect(validateManifestV2(manifest({ register: 'r', schema: 's', bulkEdit: { fields: ['status', 'theme'] }, bulkTransitions: true })).valid).toBe(true)
	})

	it('refuses a non-array fields, naming the key', () => {
		const result = validateManifestV2(manifest({ register: 'r', schema: 's', bulkEdit: { fields: 'status' } }))
		expect(result.valid).toBe(false)
		expect(JSON.stringify(result.errors)).toContain('fields')
	})

	it('refuses a non-boolean bulkTransitions', () => {
		expect(validateManifestV2(manifest({ register: 'r', schema: 's', bulkTransitions: 'yes' })).valid).toBe(false)
	})
})
