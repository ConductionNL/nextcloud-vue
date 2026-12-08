/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * #2194: a term OpenRegister's parser refuses (400 { error, position, term })
 * is not "No items found": the search source says why and keeps the previous
 * search's results.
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
	kinds: [
		{ id: 'cases', label: 'Zaken', register: 'dossiq', schema: 'case' },
		{ id: 'documents', label: 'Documenten', files: true },
	],
}

const refusal = () => Object.assign(new Error('400'), { response: { status: 400, data: { error: 'Unexpected closing bracket', position: 4, term: 'abc)' } } })

beforeEach(() => {
	mockGet.mockReset()
	mockGet.mockImplementation(async (url, { params }) => {
		if (url.includes('search/providers/files')) {
			return { data: { ocs: { data: { entries: [] } } } }
		}
		if (params._search === 'abc)') {
			throw refusal()
		}
		return { data: { total: 1, results: [{ id: 'c1', title: 'Verlichting fietspad Lindelaan' }] } }
	})
})

describe('search source: a refused term', () => {
	it('keeps the previous results and the previous term, and says why', async () => {
		const source = resolveIndexSource('search', CONFIG)
		await source.load({ searchTerm: 'Lindelaan' })
		expect(source.rows()).toHaveLength(1)
		expect(source.note()).toBe('')

		await source.load({ searchTerm: 'abc)' })
		expect(source.rows()).toHaveLength(1)
		expect(source.rows()[0].title).toBe('Verlichting fietspad Lindelaan')
		expect(source.term()).toBe('Lindelaan')
		expect(source.total()).toBe(1)
		expect(source.loading()).toBe(false)
		expect(source.note()).toContain('Unexpected closing bracket')
		expect(source.note()).toContain('4')
	})

	it('clears the note on the next readable search', async () => {
		const source = resolveIndexSource('search', CONFIG)
		await source.load({ searchTerm: 'abc)' })
		expect(source.note()).not.toBe('')
		expect(source.rows()).toHaveLength(0)
		await source.load({ searchTerm: 'Lindelaan' })
		expect(source.note()).toBe('')
		expect(source.rows()).toHaveLength(1)
	})

	it('a failure other than a refusal still drops that kind silently', async () => {
		mockGet.mockImplementation(async (url) => {
			if (url.includes('search/providers/files')) {
				return { data: { ocs: { data: { entries: [] } } } }
			}
			throw Object.assign(new Error('500'), { response: { status: 500, data: {} } })
		})
		const source = resolveIndexSource('search', CONFIG)
		await source.load({ searchTerm: 'Lindelaan' })
		expect(source.note()).toBe('')
		expect(source.rows()).toHaveLength(0)
	})
})
