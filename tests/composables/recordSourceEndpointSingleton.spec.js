/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A detail page over a `sourceConfig.singleton` endpoint reads the one record
 * the url names, on a route without an id (nextcloud-vue#3765,
 * endpoint-source-crud).
 */
const mockGet = jest.fn()
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: (...a) => mockGet(...a) } }))
jest.mock('@nextcloud/router', () => ({ generateUrl: (url) => `/index.php${url}` }))

import { resolveRecordSource, SINGLETON_RECORD } from '../../src/composables/indexSources.js'

beforeEach(() => mockGet.mockReset())

describe('endpoint record source, singleton', () => {
	it('reads the url as it is for the singleton key', async () => {
		mockGet.mockResolvedValue({ data: { settings: { retention: 30 } } })
		const source = resolveRecordSource('endpoint')
		source.configure({ url: '/apps/learniq/api/accessibility', singleton: true, recordPath: 'settings' })

		await source.loadRecord(SINGLETON_RECORD)

		expect(mockGet).toHaveBeenCalledWith('/index.php/apps/learniq/api/accessibility')
		expect(source.record(SINGLETON_RECORD)).toEqual({ retention: 30 })
	})

	it('still fills in an id when the route has one', async () => {
		mockGet.mockResolvedValue({ data: { id: 'r1' } })
		const source = resolveRecordSource('endpoint')
		source.configure({ url: '/apps/x/api/y/{id}', singleton: true })

		await source.loadRecord('r1')

		expect(mockGet).toHaveBeenCalledWith('/index.php/apps/x/api/y/r1')
	})

	it('reads nothing for a url without {id} when the page is not a singleton', async () => {
		const error = jest.spyOn(console, 'error').mockImplementation(() => {})
		const source = resolveRecordSource('endpoint')
		source.configure({ url: '/apps/x/api/y' })

		expect(await source.loadRecord(SINGLETON_RECORD)).toBeNull()
		expect(mockGet).not.toHaveBeenCalled()
		expect(source.recordError(SINGLETON_RECORD)).toBe(404)
		error.mockRestore()
	})
})
