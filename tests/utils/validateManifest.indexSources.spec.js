/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The v2 manifest accepts `config.sources` on an index page and refuses a
 * source without a schema or with an unknown key.
 *
 * @spec openspec/changes/multi-source-index-timeline/specs/index-sources/spec.md#requirement-an-index-page-can-list-the-union-of-several-schemas
 */

import { validateManifest } from '../../src/utils/validateManifest.js'

const V2_SCHEMA_URL = 'https://raw.githubusercontent.com/ConductionNL/nextcloud-vue/main/src/schemas/app-manifest-v2.schema.json'

/**
 * A minimal v2 manifest with one index page over the given sources.
 *
 * @param {Array<object>} sources The page's sources.
 * @return {object} The manifest.
 */
function manifestWith(sources) {
	return {
		$schema: V2_SCHEMA_URL,
		version: '1.0.0',
		menu: [{ id: 'post', label: 'Post', route: 'post', order: 10 }],
		pages: [{ id: 'post', route: '/post', type: 'index', title: 'Post', config: { register: 'mail', sources } }],
	}
}

describe('config.sources on an index page', () => {
	it('accepts several schemas with their register, label and limit', () => {
		const result = validateManifest(manifestWith([{ schema: 'email', label: 'E-mail' }, { register: 'post', schema: 'letter', label: 'Letter', limit: 20 }]))
		expect(result.errors).toEqual([])
		expect(result.valid).toBe(true)
	})

	it('refuses a source without a schema', () => {
		expect(validateManifest(manifestWith([{ label: 'E-mail' }])).valid).toBe(false)
	})

	it('refuses a source with an unknown key', () => {
		expect(validateManifest(manifestWith([{ schema: 'email', colour: 'red' }])).valid).toBe(false)
	})
})
