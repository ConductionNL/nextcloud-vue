/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * An endpoint index reports the total of its last answer through `total()`,
 * read at `sourceConfig.totalPath` (`total` by default), else the rows the
 * answer held. CnIndexPage gives a named source's `total()` to its count line
 * and pager, so without it an endpoint list (portaliq's narrowed Portals
 * list) showed no "{shown} of {total}" line and no footer note.
 *
 * @spec openspec/changes/archive/2026-12-05-index-endpoint-source-total/specs/index-page/spec.md#requirement-an-endpoint-index-reports-its-total
 */
const mockGet = jest.fn()
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: (...a) => mockGet(...a) } }))
jest.mock('@nextcloud/router', () => ({ generateUrl: (url) => `/index.php${url}` }))

import { resolveIndexSource } from '../../src/composables/indexSources.js'

beforeEach(() => mockGet.mockReset())

describe('endpoint source total', () => {
	it('is 0 before anything is loaded', () => {
		expect(resolveIndexSource('endpoint').total()).toBe(0)
	})

	it('reads the answer\'s total', async () => {
		mockGet.mockResolvedValue({ data: { results: [{ id: 'noord' }, { id: 'noord-test' }], total: 2 } })
		const source = resolveIndexSource('endpoint')
		await source.load({ url: '/apps/portaliq/api/portal-admin/portals', rowsPath: 'results', totalPath: 'total' })
		expect(source.total()).toBe(2)
		expect(source.rows()).toHaveLength(2)
	})

	it('reads the total at totalPath, which may exceed the rows on this page', async () => {
		mockGet.mockResolvedValue({ data: { items: [{ id: 1 }], meta: { count: 40 } } })
		const source = resolveIndexSource('endpoint')
		await source.load({ url: '/apps/x/api/y', rowsPath: 'items', totalPath: 'meta.count' })
		expect(source.total()).toBe(40)
	})

	it('counts the rows when the answer names no total', async () => {
		const source = resolveIndexSource('endpoint')
		mockGet.mockResolvedValueOnce({ data: [{ id: 1 }, { id: 2 }, { id: 3 }] })
		await source.load({ url: '/apps/x/api/y' })
		expect(source.total()).toBe(3)
		mockGet.mockResolvedValueOnce({ data: { results: [{ id: 1 }], total: 'many' } })
		await source.load({ url: '/apps/x/api/y' })
		expect(source.total()).toBe(1)
	})

	it('drops back to 0 on a refusal and without a url', async () => {
		const source = resolveIndexSource('endpoint')
		mockGet.mockResolvedValueOnce({ data: { results: [{ id: 1 }], total: 1 } })
		await source.load({ url: '/apps/x/api/y' })
		expect(source.total()).toBe(1)
		mockGet.mockRejectedValueOnce({ response: { status: 403, data: {} } })
		await source.load({ url: '/apps/x/api/y' })
		expect(source.total()).toBe(0)
		mockGet.mockResolvedValueOnce({ data: { results: [{ id: 1 }], total: 1 } })
		await source.load({ url: '/apps/x/api/y' })
		jest.spyOn(console, 'error').mockImplementation(() => {})
		await source.load({ channel: 'email' })
		expect(source.total()).toBe(0)
	})

	it('keeps totalPath out of the request', async () => {
		mockGet.mockResolvedValue({ data: { results: [], total: 0 } })
		const source = resolveIndexSource('endpoint')
		await source.load({ url: '/apps/x/api/y', totalPath: 'total', status: 'draft' })
		expect(mockGet).toHaveBeenCalledWith('/index.php/apps/x/api/y', { params: { status: 'draft' } })
	})
})
