/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * An index page's query presets merge by `id`: an install's delta retitles one
 * preset without resending the columns and lenses of every preset the page ships.
 *
 * @spec openspec/changes/delta-query-presets-by-id/specs/manifest-delta-merge/spec.md
 */
const { KEYED_ARRAYS, mergeManifestDelta } = require('../../src/utils/mergeManifestDelta.js')

const BASE = {
	pages: [{
		id: 'Clients',
		type: 'index',
		config: {
			queryPresets: [
				{ id: 'organisations', match: { type: 'organization' }, title: 'Organisations', columns: [{ key: 'name' }, { key: 'kvkNumber' }] },
				{ id: 'people', match: { type: 'person' }, title: 'People', columns: [{ key: 'name' }] },
			],
		},
	}],
}

describe('mergeManifestDelta query presets', () => {
	it('merges queryPresets by id', () => {
		expect(KEYED_ARRAYS.queryPresets).toBe('id')
	})

	it('patches one preset and keeps the rest of it and the others', () => {
		const { manifest } = mergeManifestDelta(BASE, {
			pages: [{ id: 'Clients', config: { queryPresets: [{ id: 'organisations', title: 'Ondernemingen' }] } }],
		})
		const presets = manifest.pages[0].config.queryPresets
		expect(presets.map((preset) => preset.title)).toEqual(['Ondernemingen', 'People'])
		expect(presets[0].columns).toEqual([{ key: 'name' }, { key: 'kvkNumber' }])
		expect(presets[0].match).toEqual({ type: 'organization' })
	})

	it('adds a new preset and removes one by id', () => {
		const { manifest } = mergeManifestDelta(BASE, {
			pages: [{ id: 'Clients', config: { queryPresets: [{ id: 'people', $op: 'remove' }, { id: 'new', match: { type: 'x' }, title: 'X' }] } }],
		})
		expect(manifest.pages[0].config.queryPresets.map((preset) => preset.id)).toEqual(['organisations', 'new'])
	})

	it('leaves the base untouched', () => {
		mergeManifestDelta(BASE, { pages: [{ id: 'Clients', config: { queryPresets: [{ id: 'organisations', title: 'Y' }] } }] })
		expect(BASE.pages[0].config.queryPresets[0].title).toBe('Organisations')
	})
})
