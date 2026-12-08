/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A counted tab that asks exactly what the list on screen asked takes that
 * answer's total instead of reading the endpoint again. dossiq's Inbox
 * counted its "all" tab with the very GET its list had just made: two
 * identical /api/intake/triage reads on every open (live, 8 Dec 2026).
 *
 * @spec openspec/specs/index-list-board-look/spec.md#requirement-a-named-source-counts-its-quick-filters
 */

var mockGet = jest.fn()
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: (...a) => mockGet(...a) } }))
jest.mock('@nextcloud/router', () => ({ generateUrl: (url) => `/index.php${url}`, generateOcsUrl: (url) => url }))

import { resolveIndexSource } from '../../src/composables/indexSources.js'

const sourceConfig = { url: '/apps/x/api/triage', rowsPath: 'results' }

beforeEach(() => mockGet.mockReset())

describe('endpoint source count', () => {
	it('answers a count of the request the rows came from with their total, without a read', async () => {
		mockGet.mockResolvedValue({ data: { results: [{ id: 'm1' }, { id: 'm2' }], total: 7 } })
		const source = resolveIndexSource('endpoint', sourceConfig, {})
		await source.load(sourceConfig)

		expect(await source.count({ ...sourceConfig })).toBe(7)
		expect(mockGet).toHaveBeenCalledTimes(1)
	})

	it('reads the endpoint for a tab whose request differs in a parameter', async () => {
		mockGet.mockResolvedValueOnce({ data: { results: [{ id: 'm1' }], total: 7 } })
		mockGet.mockResolvedValueOnce({ data: { results: [], total: 3 } })
		const source = resolveIndexSource('endpoint', sourceConfig, {})
		await source.load(sourceConfig)

		expect(await source.count({ ...sourceConfig, suggestion: 'IS NULL' })).toBe(3)
		expect(mockGet).toHaveBeenCalledTimes(2)
		expect(mockGet.mock.calls[1][1].params).toEqual({ suggestion: 'IS NULL' })
	})

	it('takes the parameters in any order as the same request', async () => {
		mockGet.mockResolvedValue({ data: { results: [], total: 4 } })
		const source = resolveIndexSource('endpoint', sourceConfig, {})
		await source.load({ ...sourceConfig, channel: 'email', scope: 'mine' })

		expect(await source.count({ ...sourceConfig, scope: 'mine', channel: 'email' })).toBe(4)
		expect(mockGet).toHaveBeenCalledTimes(1)
	})

	it('reads again after a failed load, which left no total to take', async () => {
		mockGet.mockRejectedValueOnce(Object.assign(new Error('boom'), { response: { status: 500 } }))
		mockGet.mockResolvedValueOnce({ data: { results: [], total: 2 } })
		const source = resolveIndexSource('endpoint', sourceConfig, {})
		await expect(source.load(sourceConfig)).rejects.toThrow('boom')

		expect(await source.count({ ...sourceConfig })).toBe(2)
		expect(mockGet).toHaveBeenCalledTimes(2)
	})
})
