/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * The manifest schema accepts `gallery` in an index page's `viewModes` and
 * types its `config.gallery` block.
 *
 * @spec openspec/changes/index-page-gallery-view
 */

import { validateManifest } from '../../src/utils/validateManifest.js'

const V2_SCHEMA_URL = 'https://raw.githubusercontent.com/ConductionNL/nextcloud-vue/main/src/schemas/app-manifest-v2.schema.json'

/**
 * A minimal valid v2 manifest with one index page.
 *
 * @param {object} config The page's extra config.
 * @return {object} The manifest.
 */
function index(config) {
	return {
		$schema: V2_SCHEMA_URL,
		version: '2.1.0',
		menu: [{ id: 'Assets', label: 'Assets', route: 'Assets', order: 10 }],
		pages: [{ id: 'Assets', route: '/assets', type: 'index', title: 'Assets', config: { register: 'tables', schema: 'asset', ...config } }],
	}
}

function errorsOf(manifest) {
	const result = validateManifest(manifest)
	return result.valid ? [] : result.errors
}

describe('the gallery view in the manifest', () => {
	it('accepts gallery in viewModes with a full gallery block', () => {
		expect(errorsOf(index({
			viewModes: ['table', 'gallery'],
			gallery: { coverField: 'photo', titleField: 'name', cardFields: ['owner', 'status'], cardSize: 'large' },
		}))).toEqual([])
	})

	it('refuses an unknown card size', () => {
		expect(errorsOf(index({ viewModes: ['gallery'], gallery: { coverField: 'photo', cardSize: 'huge' } }))).not.toEqual([])
	})

	it('refuses an unknown key in the gallery block', () => {
		expect(errorsOf(index({ viewModes: ['gallery'], gallery: { coverField: 'photo', coverWidth: 3 } }))).not.toEqual([])
	})
})
