const { diffManifest } = require('../../src/utils/diffManifest.js')
/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A detail page's side column merges by card `id`: a story's delta retitles
 * one side card without resending the column. A delta column holding a bare
 * widget id replaces the column, as diffManifest emits it.
 *
 * @spec openspec/changes/delta-side-column-by-id/specs/manifest-delta-merge/spec.md
 */
const { KEYED_ARRAYS, mergeManifestDelta } = require('../../src/utils/mergeManifestDelta.js')

const BASE = {
	pages: [{
		id: 'TicketDetail',
		type: 'detail',
		config: {
			sideColumn: [
				{ id: 'call-person', type: 'facts', title: 'Caller', content: { fields: [{ path: 'name' }] } },
				{ id: 'side-cm-client', type: 'facts', title: 'Client', content: { fields: [{ path: 'name' }] } },
			],
		},
	}],
}

/**
 * @param {object} manifest A merged manifest.
 * @return {object[]} Its side column.
 */
function column(manifest) {
	return manifest.pages[0].config.sideColumn
}

describe('mergeManifestDelta side column', () => {
	it('merges sideColumn by id', () => {
		expect(KEYED_ARRAYS.sideColumn).toBe('id')
	})

	it('retitles one card and keeps the rest of it and the others', () => {
		const { manifest } = mergeManifestDelta(BASE, {
			pages: [{ id: 'TicketDetail', config: { sideColumn: [{ id: 'call-person', title: 'Ondernemer' }] } }],
		})
		expect(column(manifest).map((card) => card.title)).toEqual(['Ondernemer', 'Client'])
		expect(column(manifest)[0].content).toEqual({ fields: [{ path: 'name' }] })
		expect(column(manifest)[0].type).toBe('facts')
	})

	it('adds, removes and reorders cards by id', () => {
		const { manifest } = mergeManifestDelta(BASE, {
			pages: [{
				id: 'TicketDetail',
				config: {
					sideColumn: [{ id: 'call-person', $op: 'remove' }, { id: 'company', type: 'facts', title: 'Onderneming' }],
					__order: { sideColumn: ['company', 'side-cm-client'] },
				},
			}],
		})
		expect(column(manifest).map((card) => card.id)).toEqual(['company', 'side-cm-client'])
	})

	it('replaces the column when the delta holds a bare widget id', () => {
		const { manifest } = mergeManifestDelta(BASE, {
			pages: [{ id: 'TicketDetail', config: { sideColumn: ['ticket-related', { id: 'call-person', type: 'facts', title: 'Ondernemer' }] } }],
		})
		expect(column(manifest)).toEqual(['ticket-related', { id: 'call-person', type: 'facts', title: 'Ondernemer' }])
	})

	it('round-trips a diff of a column with bare ids', () => {
		const edited = JSON.parse(JSON.stringify(BASE))
		edited.pages[0].config.sideColumn = ['ticket-related', ...edited.pages[0].config.sideColumn]
		const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
		const delta = diffManifest(BASE, edited)
		warn.mockRestore()
		expect(mergeManifestDelta(BASE, delta).manifest).toEqual(edited)
	})

	it('round-trips a keyed diff of a column', () => {
		const edited = JSON.parse(JSON.stringify(BASE))
		edited.pages[0].config.sideColumn[1].title = 'Onderneming'
		edited.pages[0].config.sideColumn.reverse()
		const delta = diffManifest(BASE, edited)
		expect(mergeManifestDelta(BASE, delta).manifest).toEqual(edited)
	})
})
