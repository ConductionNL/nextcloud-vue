/**
 * Tests for the manifest `references` block (openregister app-route-references).
 *
 * OpenRegister reads `references.picker` to give an app its own Smart Picker
 * entry; these tests pin which shapes the v2 schema accepts.
 */

import { validateManifestV2 } from '../../src/utils/validateManifest.js'

const V2_SCHEMA_URL = 'https://raw.githubusercontent.com/ConductionNL/nextcloud-vue/main/src/schemas/app-manifest-v2.schema.json'

/**
 * Build a minimal valid v2 manifest carrying the supplied references block.
 *
 * @param {*} references The references block under test.
 * @return {object} Complete v2 manifest.
 */
function manifestWithReferences(references) {
	return { $schema: V2_SCHEMA_URL, version: '2.10.0', menu: [], pages: [], references }
}

describe('references block', () => {
	it.each([
		[{ picker: true }],
		[{ picker: false }],
		[{ picker: { schemas: ['lead', 'client'] } }],
		[{ picker: {} }],
		[{ pages: true, excludePages: ['Settings'] }],
	])('accepts %j', (references) => {
		expect(validateManifestV2(manifestWithReferences(references)).valid).toBe(true)
	})

	it.each([
		[{ picker: 'yes' }],
		[{ picker: ['lead'] }],
		[{ picker: { schemas: [] } }],
		[{ picker: { schemas: ['lead', 3] } }],
		[{ picker: { schemas: 'lead' } }],
		[{ pickers: true }],
	])('rejects %j', (references) => {
		expect(validateManifestV2(manifestWithReferences(references)).valid).toBe(false)
	})
})
