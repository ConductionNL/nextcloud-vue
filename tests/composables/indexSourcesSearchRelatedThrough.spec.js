/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * dossiq#6606 (DqZoekresultaten): a case document names its case under Linked
 * and opens on it. The document record holds no case reference; the join row
 * does, so a kind's `relatedThrough` reads the owner through the join.
 *
 * @spec openspec/changes/search-related-through/specs/search-related-through/spec.md
 */
const mockGet = jest.fn()
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: (...a) => mockGet(...a) } }))
jest.mock('@nextcloud/router', () => ({
	generateUrl: (url, params = {}) => `/index.php${url.replace(/\{(\w+)\}/g, (m, k) => params[k])}`,
	generateOcsUrl: (url) => `/ocs/v2.php/${url}`,
}))

import { resolveIndexSource } from '../../src/composables/indexSources.js'

const KIND = {
	id: 'documents',
	label: 'Documents',
	register: 'dossiq',
	schema: 'informatieobject',
	subtitleTemplate: 'case file {case.identifier}',
	linkedTemplate: 'Case {case.identifier}',
	href: '/apps/dossiq/cases/{case.id}',
	relatedThrough: { schema: 'zaakinformatieobject', field: 'informatieobject', target: 'case', targetSchema: 'case', as: 'case' },
}

const DOCUMENTS = {
	total: 2,
	results: [
		{ id: 'io-1', title: 'Testaanvraag kapvergunning.pdf' },
		{ id: 'io-2', title: 'Testaanvraag bijlage.pdf' },
	],
}

/**
 * Answer the search, the join rows and the cases; case-2 is not readable.
 *
 * @param {string} url The requested url.
 * @param {object} [options] The request options.
 * @return {Promise<object>} The response.
 */
function answer(url, options = {}) {
	if (url.endsWith('/objects/dossiq/informatieobject')) {
		return Promise.resolve({ data: DOCUMENTS })
	}
	if (url.endsWith('/objects/dossiq/zaakinformatieobject')) {
		const io = options.params.informatieobject
		return Promise.resolve({ data: { results: [{ id: `zio-${io}`, informatieobject: io, case: io === 'io-1' ? 'case-1' : 'case-2' }] } })
	}
	if (url.endsWith('/objects/dossiq/case/case-1')) {
		return Promise.resolve({ data: { id: 'case-1', identifier: '2026-0110', title: 'Kapvergunning Lindelaan' } })
	}
	if (url.endsWith('/objects/dossiq/case/case-2')) {
		return Promise.reject(Object.assign(new Error('Not found'), { response: { status: 404 } }))
	}
	return Promise.reject(new Error(`unexpected ${url}`))
}

beforeEach(() => {
	mockGet.mockReset()
	mockGet.mockImplementation(answer)
})

describe('search source, relatedThrough', () => {
	it('names the case a document belongs to and opens the document on it', async () => {
		const config = { term: 'Testaanvraag', kinds: [KIND] }
		const source = resolveIndexSource('search', config, {})
		await source.load({ ...config, kind: 'all' })
		const row = source.rows().find((r) => r.title === 'Testaanvraag kapvergunning.pdf')
		expect(row.subtitle).toBe('case file 2026-0110')
		expect(row.linked).toBe('Case 2026-0110')
		expect(row.href).toBe('/index.php/apps/dossiq/cases/case-1')
	})

	it('keeps a document whose case the reader may not read, without a link', async () => {
		const config = { term: 'Testaanvraag', kinds: [KIND] }
		const source = resolveIndexSource('search', config, {})
		await source.load({ ...config, kind: 'all' })
		const row = source.rows().find((r) => r.title === 'Testaanvraag bijlage.pdf')
		expect(row).toBeDefined()
		expect(row.subtitle).toBe('')
		expect(row.linked).toBe('')
		expect(row.href).toBe('')
	})

	it('reads each join row by the document id and each case once', async () => {
		const config = { term: 'Testaanvraag', kinds: [KIND] }
		const source = resolveIndexSource('search', config, {})
		await source.load({ ...config, kind: 'all' })
		const joinCalls = mockGet.mock.calls.filter(([url]) => url.endsWith('/zaakinformatieobject'))
		expect(joinCalls.map(([, options]) => options.params)).toEqual([
			{ informatieobject: 'io-1', _limit: 1 },
			{ informatieobject: 'io-2', _limit: 1 },
		])
		expect(mockGet.mock.calls.filter(([url]) => url.includes('/objects/dossiq/case/'))).toHaveLength(2)
	})
})
