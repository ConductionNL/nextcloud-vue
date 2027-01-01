/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * An endpoint source with `requiresInput: true` requests nothing until the
 * search box or one of its `searchFields` holds a value: filinq's entity
 * search refuses an empty search, so the page must not open on an error.
 *
 * @spec openspec/changes/endpoint-requires-input/specs/index-page/spec.md#requirement-an-endpoint-source-may-wait-for-a-search-value
 */

var mockGet = jest.fn()
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: (...a) => mockGet(...a) } }))
jest.mock('@nextcloud/router', () => ({ generateUrl: (url) => `/index.php${url}`, generateOcsUrl: (url) => url }))

import { resolveIndexSource } from '../../src/composables/indexSources.js'

const sourceConfig = {
	url: '/apps/filinq/api/entity-search',
	rowsPath: 'results',
	searchParam: 'query',
	searchFields: { type: { param: 'type', single: true } },
	requiresInput: true,
}

beforeEach(() => {
	mockGet.mockReset()
	mockGet.mockResolvedValue({ data: { results: [{ id: 'e1' }], total: 1 } })
})

describe('endpoint source that waits for a search value', () => {
	it('requests nothing without a search value or filter', async () => {
		const source = resolveIndexSource('endpoint', sourceConfig, {})
		await source.load({ ...sourceConfig, query: '  ', type: '' })

		expect(mockGet).not.toHaveBeenCalled()
		expect(source.rows()).toEqual([])
		expect(Number.isNaN(await source.count({ ...sourceConfig }))).toBe(true)
	})

	it('requests once the search box holds a value, without sending requiresInput', async () => {
		const source = resolveIndexSource('endpoint', sourceConfig, {})
		await source.load({ ...sourceConfig, query: 'Jansen' })

		expect(mockGet).toHaveBeenCalledWith('/index.php/apps/filinq/api/entity-search', { params: { query: 'Jansen' } })
		expect(source.rows().map((row) => row.id)).toEqual(['e1'])
	})

	it('requests once a filter holds a value', async () => {
		const source = resolveIndexSource('endpoint', sourceConfig, {})
		await source.load({ ...sourceConfig, type: 'person' })

		expect(mockGet).toHaveBeenCalledWith('/index.php/apps/filinq/api/entity-search', { params: { type: 'person' } })
	})

	it('requests right away without requiresInput', async () => {
		const { requiresInput, ...plain } = sourceConfig
		const source = resolveIndexSource('endpoint', plain, {})
		await source.load({ ...plain })

		expect(mockGet).toHaveBeenCalledTimes(1)
		expect(requiresInput).toBe(true)
	})
})
