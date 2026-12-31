/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The endpoint source deletes a row through `sourceConfig.deleteEndpoint`,
 * and has no delete hook without it (nextcloud-vue#3765, endpoint-source-crud).
 */
const mockDelete = jest.fn()
const mockGet = jest.fn()
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: (...a) => mockGet(...a), delete: (...a) => mockDelete(...a) } }))
jest.mock('@nextcloud/router', () => ({ generateUrl: (url) => `/index.php${url}`, generateOcsUrl: (url) => url }))

import { endpointDelete, resolveIndexSource } from '../../src/composables/indexSources.js'

beforeEach(() => {
	mockDelete.mockReset()
	mockGet.mockReset()
})

describe('endpoint source delete', () => {
	it('deletes a row at deleteEndpoint with its id filled in', async () => {
		mockDelete.mockResolvedValue({ data: {} })
		const source = resolveIndexSource('endpoint', { url: '/apps/filinq/api/dictionary', deleteEndpoint: '/apps/filinq/api/dictionary/{id}' })

		await source.deleteRow({ id: 'a b' })

		expect(mockDelete).toHaveBeenCalledWith('/index.php/apps/filinq/api/dictionary/a%20b')
	})

	it('falls back to the uuid and refuses a row without an id', async () => {
		const { deleteRow } = endpointDelete('/apps/x/api/y/{id}')

		await deleteRow({ uuid: 'u-1' })
		expect(mockDelete).toHaveBeenCalledWith('/index.php/apps/x/api/y/u-1')

		await expect(deleteRow({})).rejects.toThrow('The row has no id to delete')
		expect(mockDelete).toHaveBeenCalledTimes(1)
	})

	it('passes a refused delete on to the page', async () => {
		mockDelete.mockRejectedValue(new Error('Request failed with status code 403'))
		const { deleteRow } = endpointDelete('/apps/x/api/y/{id}')

		await expect(deleteRow({ id: 1 })).rejects.toThrow('403')
	})

	it('has no delete hook without a deleteEndpoint with {id}', () => {
		expect(resolveIndexSource('endpoint', { url: '/apps/x/api/y' }).deleteRow).toBeUndefined()
		expect(endpointDelete('/apps/x/api/y')).toEqual({})
		expect(endpointDelete(undefined)).toEqual({})
	})

	it('does not send deleteEndpoint as a query parameter', async () => {
		mockGet.mockResolvedValue({ data: [] })
		const source = resolveIndexSource('endpoint')

		await source.load({ url: '/apps/x/api/y', deleteEndpoint: '/apps/x/api/y/{id}', kind: 'a' })

		expect(mockGet).toHaveBeenCalledWith('/index.php/apps/x/api/y', { params: { kind: 'a' } })
	})
	it('does not send singleton as a query parameter', async () => {
		mockGet.mockResolvedValue({ data: [] })
		const source = resolveIndexSource('endpoint')

		await source.load({ url: '/apps/x/api/y', singleton: true, kind: 'a' })

		expect(mockGet).toHaveBeenCalledWith('/index.php/apps/x/api/y', { params: { kind: 'a' } })
	})
})
