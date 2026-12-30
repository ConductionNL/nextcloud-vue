/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * DqSearchResults: a document found in an OpenRegister object's folder names
 * that object ("dossier zaak 2026-0110", Linked "Zaak 2026-0110"); the files
 * search itself only says "in <uuid>", the folder OpenRegister names by the
 * object's uuid.
 *
 * @spec openspec/changes/archive/2026-12-05-index-search-source/specs/index-page/spec.md#requirement-an-index-page-can-search-several-schemas-and-files
 */
const mockGet = jest.fn()
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: (...a) => mockGet(...a) } }))
jest.mock('@nextcloud/router', () => ({
	generateUrl: (url, params = {}) => `/index.php${url.replace(/\{(\w+)\}/g, (m, k) => params[k])}`,
	generateOcsUrl: (url) => `/ocs/v2.php/${url}`,
}))

import { resolveIndexSource } from '../../src/composables/indexSources.js'

const UUID = '5e9c71e0-10cf-4313-aced-66f4cc11c871'
const CONFIG = {
	term: 'Lindelaan',
	kinds: [
		{
			id: 'documents',
			label: 'Documenten',
			files: true,
			folderObject: { register: 'dossiq', schema: 'case', subtitleTemplate: 'dossier zaak {identifier}', linkedTemplate: 'Zaak {identifier}' },
		},
	],
}

beforeEach(() => {
	mockGet.mockReset()
	mockGet.mockImplementation(async (url) => {
		if (url.includes('search/providers/files')) {
			return { data: { ocs: { data: { entries: [
				{ title: 'raadsvoorstel.pdf', subline: `in ${UUID}`, resourceUrl: '/f/1' },
				{ title: 'klachten.xlsx', subline: `in ${UUID}`, resourceUrl: '/f/2' },
				{ title: 'los.pdf', subline: 'in Documenten', resourceUrl: '/f/3' },
				{ title: 'geheim.pdf', subline: 'in 11111111-2222-3333-4444-555555555555', resourceUrl: '/f/4' },
			] } } } }
		}
		if (url.endsWith(`/objects/dossiq/case/${UUID}`)) {
			return { data: { id: UUID, identifier: '2026-0110' } }
		}
		throw new Error('404 ' + url)
	})
})

describe('search: a file names the object whose folder holds it', () => {
	it('fills the line and the Linked cell from the folder object, read once per folder', async () => {
		const source = resolveIndexSource('search', CONFIG)
		await source.load({ ...CONFIG, kind: 'all' })
		const rows = source.rows()
		expect(rows[0]).toMatchObject({ title: 'raadsvoorstel.pdf', subtitle: 'dossier zaak 2026-0110', linked: 'Zaak 2026-0110' })
		expect(rows[1]).toMatchObject({ subtitle: 'dossier zaak 2026-0110', linked: 'Zaak 2026-0110' })
		expect(mockGet.mock.calls.filter(([url]) => url.endsWith(`/case/${UUID}`))).toHaveLength(1)
	})

	it('keeps the search line for a file outside an object folder or one it cannot read', async () => {
		const source = resolveIndexSource('search', CONFIG)
		await source.load({ ...CONFIG, kind: 'all' })
		const rows = source.rows()
		expect(rows[2]).toMatchObject({ subtitle: 'in Documenten', linked: '' })
		expect(rows[3]).toMatchObject({ subtitle: 'in 11111111-2222-3333-4444-555555555555', linked: '' })
	})

	it('draws the Linked column for a files kind that names one', () => {
		const source = resolveIndexSource('search', CONFIG)
		expect(source.columns.map((column) => column.key)).toContain('linked')
	})
})
