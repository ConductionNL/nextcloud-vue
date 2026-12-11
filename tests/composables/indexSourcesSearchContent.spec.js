/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * DqZoekresultaten: a document is found by a word in its file's text, and its
 * row shows the passage with the term marked (dossiq#6607).
 *
 * @spec openspec/specs/search-content-passage/spec.md#requirement-a-search-kind-can-find-its-records-by-the-text-of-their-files
 */
const mockGet = jest.fn()
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: (...a) => mockGet(...a) } }))
jest.mock('@nextcloud/router', () => ({
	generateUrl: (url, params = {}) => `/index.php${url.replace(/\{(\w+)\}/g, (m, k) => params[k])}`,
	generateOcsUrl: (url) => `/ocs/v2.php/${url}`,
}))

import { resolveIndexSource } from '../../src/composables/indexSources.js'

const CONFIG = {
	term: 'Lindelaan',
	kindAsText: true,
	kinds: [
		{ id: 'documents', label: 'Documenten', rowLabel: 'Document', register: 'dossiq', schema: 'informatieobject', contentSearch: true, contentNote: 'hit in the content' },
	],
}

const fileHit = (object, excerpt) => ({ title: 'x.pdf', subline: excerpt, resourceUrl: '/x', attributes: { kind: 'file', object, excerpt, fileId: '1', fileName: 'x.pdf' } })

beforeEach(() => {
	mockGet.mockReset()
	mockGet.mockImplementation(async (url) => {
		if (url.includes('search/providers/openregister_objects')) {
			return { data: { ocs: { data: { entries: [
				fileHit('doc-1', 'de masten langs de Lindelaan worden vervangen'),
				fileHit('doc-2', 'lantaarns aan de lindelaan'),
				fileHit('doc-secret', 'Lindelaan geheim'),
				{ title: 'obj', attributes: { kind: 'object' } },
			] } } } }
		}
		if (url.endsWith('/objects/dossiq/informatieobject')) {
			return { data: { results: [{ id: 'doc-1', title: 'Raadsvoorstel Lindelaan' }], total: 1 } }
		}
		if (url.endsWith('/objects/dossiq/informatieobject/doc-2')) {
			return { data: { id: 'doc-2', title: 'Offerte verlichting' } }
		}
		throw new Error('403 ' + url)
	})
})

describe('search: a kind finds its records by the text of their files', () => {
	it('asks the file arm narrowed to the kind', async () => {
		const source = resolveIndexSource('search', CONFIG)
		await source.load({ ...CONFIG, kind: 'all' })
		const call = mockGet.mock.calls.find(([url]) => url.includes('openregister_objects'))
		expect(call[1].params).toMatchObject({ term: 'Lindelaan', register: 'dossiq', schema: 'informatieobject', scopes: 'files' })
	})

	it('puts the passage on the record found by its fields, and adds a record found only in a file', async () => {
		const source = resolveIndexSource('search', CONFIG)
		await source.load({ ...CONFIG, kind: 'all' })
		const rows = source.rows()
		expect(rows.map((row) => row.title)).toEqual(['Raadsvoorstel Lindelaan', 'Offerte verlichting'])
		expect(rows[0]).toMatchObject({ passage: 'de masten langs de Lindelaan worden vervangen', passageTerm: 'Lindelaan', kindNote: 'hit in the content' })
		expect(rows[1]).toMatchObject({ passage: 'lantaarns aan de lindelaan', kindText: 'Document' })
		expect(source.total()).toBe(2)
	})

	it('leaves out a record the reader may not read', async () => {
		const source = resolveIndexSource('search', CONFIG)
		await source.load({ ...CONFIG, kind: 'all' })
		expect(source.rows().some((row) => row.object.id === 'doc-secret')).toBe(false)
	})

	it('a kind without contentSearch does not ask the file arm, and its rows carry no passage', async () => {
		const plain = { ...CONFIG, kinds: [{ ...CONFIG.kinds[0], contentSearch: false }] }
		const source = resolveIndexSource('search', plain)
		await source.load({ ...plain, kind: 'all' })
		expect(mockGet.mock.calls.some(([url]) => url.includes('openregister_objects'))).toBe(false)
		expect(source.rows()[0]).toMatchObject({ passage: '', kindNote: '' })
	})

	it('a failing file arm still answers the field search', async () => {
		const answer = mockGet.getMockImplementation()
		mockGet.mockImplementation(async (url, options) => {
			if (url.includes('openregister_objects')) {
				throw new Error('500')
			}
			return answer(url, options)
		})
		const source = resolveIndexSource('search', CONFIG)
		await source.load({ ...CONFIG, kind: 'all' })
		expect(source.rows().length).toBeGreaterThan(0)
	})

	it('the Result column draws the passage and the Kind column the note', () => {
		const source = resolveIndexSource('search', CONFIG)
		const title = source.columns.find((column) => column.key === 'title')
		const kind = source.columns.find((column) => column.key === 'kindText')
		expect(title).toMatchObject({ passage: 'passage', passageTerm: 'passageTerm' })
		expect(kind).toMatchObject({ secondary: 'kindNote' })
	})
})

describe('search: a kind whose files sit with another record (contentSearch { schema, matchField })', () => {
	// A case document's file is homed in its case's folder, so OpenRegister
	// names the case as the file's owner; the document is found by its fileId.
	const BY_FILE = { ...CONFIG, kinds: [{ ...CONFIG.kinds[0], contentSearch: { schema: 'case', matchField: 'fileId' } }] }
	const caseHit = (fileId, excerpt) => ({ title: 'x.txt', attributes: { kind: 'file', object: 'case-1', excerpt, fileId, fileName: 'x.txt', schema: '50' } })

	beforeEach(() => {
		mockGet.mockReset()
		mockGet.mockImplementation(async (url, options = {}) => {
			if (url.includes('search/providers/openregister_objects')) {
				return { data: { ocs: { data: { entries: [
					caseHit('106', 'boeidelen in antraciet, Lindelaan'),
					caseHit('107', 'Lindelaan, tweede brief'),
					caseHit('108', 'Lindelaan in een bijlage zonder document'),
				] } } } }
			}
			if (url.endsWith('/objects/dossiq/informatieobject') && options.params && options.params.fileId !== undefined) {
				const byFile = { 106: { id: 'doc-1', title: 'Adviesbrief welstand' }, 107: { id: 'doc-2', title: 'Tweede brief' } }
				const record = byFile[options.params.fileId]
				return { data: { results: record ? [record] : [], total: record ? 1 : 0 } }
			}
			if (url.endsWith('/objects/dossiq/informatieobject')) {
				return { data: { results: [{ id: 'doc-1', title: 'Adviesbrief welstand' }], total: 1 } }
			}
			if (url.endsWith('/objects/dossiq/informatieobject/doc-2')) {
				return { data: { id: 'doc-2', title: 'Tweede brief' } }
			}
			throw new Error('403 ' + url)
		})
	})

	it('searches the files of the named schema', async () => {
		const source = resolveIndexSource('search', BY_FILE)
		await source.load({ ...BY_FILE, kind: 'all' })
		const call = mockGet.mock.calls.find(([url]) => url.includes('openregister_objects'))
		expect(call[1].params).toMatchObject({ register: 'dossiq', schema: 'case', scopes: 'files' })
	})

	it('finds the record whose matchField holds the hit file, and leaves a file with no record out', async () => {
		const source = resolveIndexSource('search', BY_FILE)
		await source.load({ ...BY_FILE, kind: 'all' })
		const rows = source.rows()
		expect(rows.map((row) => row.title)).toEqual(['Adviesbrief welstand', 'Tweede brief'])
		expect(rows[0]).toMatchObject({ passage: 'boeidelen in antraciet, Lindelaan', kindNote: 'hit in the content' })
		expect(rows[1]).toMatchObject({ passage: 'Lindelaan, tweede brief' })
		expect(source.total()).toBe(2)
		const lookups = mockGet.mock.calls.filter(([url, options]) => url.endsWith('/objects/dossiq/informatieobject') && options && options.params && options.params.fileId !== undefined)
		expect(lookups.map(([, options]) => options.params.fileId).sort()).toEqual(['106', '107', '108'])
	})
})
