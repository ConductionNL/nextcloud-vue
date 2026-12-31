/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * An endpoint source may read keys of the page address (`queryParams`) and
 * fill them into its url: filinq's versions page reads
 * /apps/filinq/api/documents/{fileId}/versions with `?fileId=` from its own
 * address. A url that names a key the request does not hold is not read.
 *
 * @spec openspec/changes/endpoint-url-from-route/specs/index-page/spec.md#requirement-an-endpoint-source-may-fill-its-url-from-the-page-address
 */

var mockGet = jest.fn()
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: (...a) => mockGet(...a) } }))
jest.mock('@nextcloud/router', () => ({ generateUrl: (url) => `/index.php${url}`, generateOcsUrl: (url) => url }))

import { routeQueryParams } from '../../src/components/CnIndexPage/useNamedSource.js'
import { resolveIndexSource } from '../../src/composables/indexSources.js'

const sourceConfig = {
	url: '/apps/filinq/api/documents/{fileId}/versions',
	rowsPath: 'results',
	queryParams: ['fileId'],
}

beforeEach(() => mockGet.mockReset())

describe('endpoint source url from the page address', () => {
	it('offers its declared address keys, so the page reads them from the route', () => {
		const source = resolveIndexSource('endpoint', sourceConfig, {})
		expect(source.queryParams).toEqual(['fileId'])
		expect(routeQueryParams(source, { fileId: '42', other: 'x' })).toEqual({ fileId: '42' })
	})

	it('fills the key into the url and leaves it out of the query', async () => {
		mockGet.mockResolvedValue({ data: { results: [{ id: 'v1' }, { id: 'v2' }], total: 2 } })
		const source = resolveIndexSource('endpoint', sourceConfig, {})
		await source.load({ ...sourceConfig, fileId: '42', limit: 20 })

		expect(mockGet).toHaveBeenCalledWith('/index.php/apps/filinq/api/documents/42/versions', { params: { limit: 20 } })
		expect(source.rows().map((row) => row.id)).toEqual(['v1', 'v2'])
		expect(await source.count({ ...sourceConfig, fileId: '42', limit: 20 })).toBe(2)
		expect(mockGet).toHaveBeenCalledTimes(1)
	})

	it('encodes the filled value', async () => {
		mockGet.mockResolvedValue({ data: { results: [] } })
		const source = resolveIndexSource('endpoint', sourceConfig, {})
		await source.load({ ...sourceConfig, fileId: '4/2' })

		expect(mockGet.mock.calls[0][0]).toBe('/index.php/apps/filinq/api/documents/4%2F2/versions')
	})

	it('reads nothing while the url names a key the address does not hold', async () => {
		const source = resolveIndexSource('endpoint', sourceConfig, {})
		await source.load({ ...sourceConfig })

		expect(mockGet).not.toHaveBeenCalled()
		expect(source.rows()).toEqual([])
		expect(Number.isNaN(await source.count({ ...sourceConfig }))).toBe(true)
	})

	it('never reads one of its own keys from the address', () => {
		const source = resolveIndexSource('endpoint', { ...sourceConfig, queryParams: ['url', 'rowsPath', 'fileId'] }, {})
		expect(source.queryParams).toEqual(['fileId'])
		expect(routeQueryParams(source, { url: '/apps/other/api/secret', rowsPath: 'x', fileId: '42' })).toEqual({ fileId: '42' })
	})

	it('keeps a url without placeholders as it was', async () => {
		mockGet.mockResolvedValue({ data: { results: [{ id: 'a' }] } })
		const source = resolveIndexSource('endpoint', { url: '/apps/x/api/list' }, {})
		await source.load({ url: '/apps/x/api/list', status: 'open' })

		expect(mockGet).toHaveBeenCalledWith('/index.php/apps/x/api/list', { params: { status: 'open' } })
		expect(source.queryParams).toEqual([])
	})
})
