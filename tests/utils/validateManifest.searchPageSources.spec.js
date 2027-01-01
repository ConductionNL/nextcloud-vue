/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Schema cover for a search page's own `sources` (CnSearchPage): each list
 * has an id, a label, a schema or an app endpoint, and the route a result
 * opens. The index page's `sources` shape must not refuse them.
 *
 * Run against the COMPILED validator, which is what the app loads at runtime.
 */

import { validateManifestV2 } from '../../src/utils/validateManifest.js'

const V2_SCHEMA_URL = 'https://raw.githubusercontent.com/ConductionNL/nextcloud-vue/main/src/schemas/app-manifest-v2.schema.json'

/**
 * Build a minimal valid v2 manifest carrying one search page.
 *
 * @param {Array<object>} sources The page's `config.sources`.
 * @return {object} Complete v2 manifest.
 */
function searchPage(sources) {
	return {
		$schema: V2_SCHEMA_URL,
		version: '2.25.0',
		menu: [{ id: 'M', label: 'M', route: 'Search' }],
		pages: [{
			id: 'Search',
			route: '/search',
			type: 'search',
			title: 'Search',
			config: { title: 'Search', typeLabel: 'Type', sources },
		}],
	}
}

describe('page type — search, its own sources', () => {
	it('accepts a schema list with an id, a route name and result fields', () => {
		const result = validateManifestV2(searchPage([
			{ id: 'meetings', label: 'Meetings', register: 'decidiq', schema: 'meeting', route: 'MeetingDetail', titleField: 'title', snippetField: 'summary', subtitleField: 'date', limit: 10 },
		]))
		expect(result.errors).toEqual([])
		expect(result.valid).toBe(true)
	})

	it('accepts an endpoint list and a route object filled from the row', () => {
		const result = validateManifestV2(searchPage([
			{ id: 'docs', label: 'Documents', url: '/apps/decidiq/api/search/documents', route: { name: 'DocumentDetail', params: { id: 'id' } } },
		]))
		expect(result.errors).toEqual([])
		expect(result.valid).toBe(true)
	})

	it('still refuses a list with neither a schema nor an endpoint, and an unknown key', () => {
		expect(validateManifestV2(searchPage([{ id: 'x', label: 'X' }])).valid).toBe(false)
		expect(validateManifestV2(searchPage([{ schema: 'meeting', colour: 'red' }])).valid).toBe(false)
	})

	it('keeps the index page shape: a schema list with register, label and limit', () => {
		const manifest = searchPage([])
		manifest.pages[0] = { id: 'Search', route: '/all', type: 'index', title: 'All', config: { register: 'r', sources: [{ schema: 'a', label: 'A', limit: 5 }, { register: 'r', schema: 'b' }] } }
		expect(validateManifestV2(manifest).errors).toEqual([])
	})
})
