/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A column's `compute` must name one of the kinds computeField.js knows.
 */

import { COMPUTE_KINDS } from '../../src/utils/computeField.js'
import { validateManifest } from '../../src/utils/validateManifest.js'

const V2_SCHEMA_URL = 'https://raw.githubusercontent.com/ConductionNL/nextcloud-vue/main/src/schemas/app-manifest-v2.schema.json'

/**
 * A v2 manifest with one index page carrying the given columns.
 *
 * @param {Array} columns The page's columns.
 * @return {object} The manifest.
 */
function manifestWithColumns(columns) {
	return {
		$schema: V2_SCHEMA_URL,
		version: '2.7.0',
		menu: [{ id: 'items', label: 'Items', route: 'items', order: 10 }],
		pages: [
			{
				id: 'items',
				route: '/items',
				type: 'index',
				title: 'Items',
				config: { register: 'myapp', schema: 'item', columns },
			},
		],
	}
}

describe('column compute kinds', () => {
	it('accepts every known compute kind', () => {
		for (const kind of COMPUTE_KINDS) {
			const result = validateManifest(manifestWithColumns([{ key: 'total', label: 'Total', compute: { kind } }]))
			expect(result.errors.filter((e) => e.includes('/compute'))).toEqual([])
		}
	})

	it('rejects a compute with an unknown kind', () => {
		const result = validateManifest(manifestWithColumns([{ key: 'total', label: 'Total', compute: { kind: 'median' } }]))
		expect(result.valid).toBe(false)
		expect(result.errors.join('\n')).toContain('pages[0]/config/columns[0]/compute')
	})

	it('rejects a compute that is not an object', () => {
		const result = validateManifest(manifestWithColumns([{ key: 'total', label: 'Total', compute: 'sum' }]))
		expect(result.valid).toBe(false)
		expect(result.errors.join('\n')).toContain('/compute')
	})
})
