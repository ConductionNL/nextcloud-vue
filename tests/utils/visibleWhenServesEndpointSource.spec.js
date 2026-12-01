/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A condition's endpoint answer serves the endpointSource read of the same
 * url: a filter gated by `visibleWhen: { endpoint: '/team' }` that lists its
 * options from `endpointSource: { url: '/team' }` read /team twice per load.
 *
 * @spec openspec/changes/condition-reads-shared-with-endpoint-sources/specs/visible-when-reads/spec.md#requirement-a-condition-read-serves-the-same-endpoint-source-read
 */

const mockGet = jest.fn()
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: (...args) => mockGet(...args), post: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({ generateUrl: (path) => '/nc' + path }))

import { fetchEndpointSource, invalidateEndpointSourceCache, rememberEndpointResponse } from '../../src/composables/useEndpointSource.js'
import { evaluateVisibleWhen } from '../../src/utils/visibleWhen.js'

describe('condition reads serve endpoint sources', () => {
	beforeEach(() => {
		invalidateEndpointSourceCache()
		mockGet.mockReset()
		global.fetch = jest.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve({ scopes: [{ value: 'mine' }, { value: 'team' }] }) })
	})

	afterEach(() => {
		delete global.fetch
	})

	it('serves the endpointSource read of the url a condition just read', async () => {
		expect(await evaluateVisibleWhen({ endpoint: '/apps/x/api/team', field: 'scopes', op: 'notEmpty' }, {})).toBe(true)
		const options = await fetchEndpointSource({ url: '/apps/x/api/team', responsePath: 'scopes' }, {})
		expect(options).toEqual([{ value: 'mine' }, { value: 'team' }])
		expect(mockGet).not.toHaveBeenCalled()
		expect(global.fetch).toHaveBeenCalledTimes(1)
	})

	it('does not serve another url, a request with params, or a failed condition read', async () => {
		mockGet.mockResolvedValue({ data: { scopes: [] } })
		await evaluateVisibleWhen({ endpoint: '/apps/x/api/team', field: 'scopes', op: 'notEmpty' }, {})
		await fetchEndpointSource({ url: '/apps/x/api/other' }, {})
		await fetchEndpointSource({ url: '/apps/x/api/team', params: { scope: 'mine' } }, {})
		expect(mockGet).toHaveBeenCalledTimes(2)

		invalidateEndpointSourceCache()
		global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 500, json: () => Promise.resolve({}) })
		expect(await evaluateVisibleWhen({ endpoint: '/apps/x/api/team2', field: 'scopes', op: 'notEmpty' }, {})).toBe(false)
		await fetchEndpointSource({ url: '/apps/x/api/team2' }, {})
		expect(mockGet).toHaveBeenCalledTimes(3)
	})

	it('never replaces a cached or running read', async () => {
		mockGet.mockResolvedValue({ data: { v: 'widget' } })
		expect(await fetchEndpointSource({ url: '/apps/x/api/v', responsePath: 'v' }, {})).toBe('widget')
		rememberEndpointResponse('/apps/x/api/v', { v: 'condition' })
		expect(await fetchEndpointSource({ url: '/apps/x/api/v', responsePath: 'v' }, {})).toBe('widget')
		rememberEndpointResponse('', { v: 'x' })
		expect(mockGet).toHaveBeenCalledTimes(1)
	})
})
