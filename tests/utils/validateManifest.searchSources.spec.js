/**
 * A type='search' page lists its sources in CnSearchPage's own shape, and a
 * type='index' page keeps its strict `sources` shape (nextcloud-vue#3955).
 */

import { validateManifest } from '../../src/utils/validateManifest.js'

const V2_SCHEMA_URL
	= 'https://raw.githubusercontent.com/ConductionNL/nextcloud-vue/main/src/schemas/app-manifest-v2.schema.json'

/**
 * A minimal v2 manifest with one page.
 *
 * @param {object} page The page.
 * @return {object} The manifest.
 */
function manifestWith(page) {
	return {
		$schema: V2_SCHEMA_URL,
		version: '2.7.0',
		menu: [{ id: page.id, label: page.id, route: page.id, order: 10 }],
		pages: [{ route: '/p', title: page.id, ...page }],
	}
}

describe('config.sources', () => {
	it('accepts a search page whose sources carry id, route, snippetField and titleField', () => {
		const result = validateManifest(manifestWith({
			id: 'Search',
			type: 'search',
			config: {
				sources: [
					{
						id: 'meetings',
						label: 'Meetings',
						register: 'decidiq',
						schema: 'meeting',
						route: 'MeetingDetail',
						snippetField: 'description',
					},
					{
						id: 'items',
						label: 'Agenda items',
						register: 'decidiq',
						schema: 'agenda-item',
						titleField: 'title',
						subtitleField: 'meeting',
					},
				],
			},
		}))
		expect(result.errors).toEqual([])
	})

	it('still accepts an index page with index sources', () => {
		const result = validateManifest(manifestWith({
			id: 'Things',
			type: 'index',
			config: {
				register: 'r',
				sources: [
					{ schema: 'a', label: 'A', limit: 10 },
					{ register: 'r', schema: 'b' },
				],
			},
		}))
		expect(result.errors).toEqual([])
	})

	it('refuses a source property neither shape defines', () => {
		const result = validateManifest(manifestWith({
			id: 'Things',
			type: 'index',
			config: { register: 'r', sources: [{ schema: 'a', colour: 'red' }] },
		}))
		expect(result.valid).toBe(false)
		expect(result.errors.join('\n')).toMatch(/config\/sources\/0|config\/sources\[0\]/)
	})
})
