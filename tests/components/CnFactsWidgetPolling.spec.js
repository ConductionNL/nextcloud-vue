/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnFactsWidget: an endpoint source with `refreshInterval` reads again on a
 * timer, stops once `stopWhen` holds, and is read once per round by widgets
 * that share the endpoint.
 *
 * @spec openspec/changes/facts-widget-polling/specs/facts-widget/spec.md#requirement-a-facts-endpoint-source-polls-while-a-job-runs
 */
var mockGet = jest.fn()

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: (...args) => mockGet(...args), post: jest.fn() },
}))

jest.mock('@nextcloud/router', () => ({
	__esModule: true,
	generateUrl: (url) => `/index.php${url}`,
}))

jest.mock('@nextcloud/auth', () => ({
	__esModule: true,
	getCurrentUser: () => ({ uid: 'kassa', isAdmin: false }),
	getRequestToken: () => 'token',
}))

import { mount } from '@vue/test-utils'
import { invalidateEndpointSourceCache } from '../../src/composables/useEndpointSource.js'

import '../../src/components/CnFactsWidget/index.js'

const CnFactsWidget = require('../../src/components/CnFactsWidget/CnFactsWidget.vue').default

/**
 * Let pending promises settle.
 *
 * @return {Promise<void>}
 */
async function settle() {
	for (let i = 0; i < 60; i++) {
		await Promise.resolve()
	}
}

/**
 * Mount the widget on a polled endpoint.
 *
 * @param {object} [source] Extra keys for the endpointSource block.
 * @return {object} The wrapper.
 */
function mountPolling(source = {}) {
	return mount(CnFactsWidget, {
		propsData: {
			content: {
				fields: [{ path: 'percent', label: 'Done' }],
				endpointSource: { url: '/apps/stackiq/api/sync/status', refreshInterval: 3, ...source },
			},
		},
		stubs: { NcLoadingIcon: true },
	})
}

beforeEach(() => {
	jest.useFakeTimers()
	mockGet.mockReset()
	invalidateEndpointSourceCache()
})

afterEach(() => {
	jest.useRealTimers()
})

describe('CnFactsWidget: endpointSource polling', () => {
	it('reads the endpoint again every refreshInterval seconds and redraws', async () => {
		mockGet
			.mockResolvedValueOnce({ data: { percent: 10, state: 'running' } })
			.mockResolvedValueOnce({ data: { percent: 40, state: 'running' } })
		const w = mountPolling()
		await settle()
		expect(mockGet).toHaveBeenCalledTimes(1)
		expect(w.text()).toContain('10')
		jest.advanceTimersByTime(3000)
		await settle()
		expect(mockGet).toHaveBeenCalledTimes(2)
		expect(w.text()).toContain('40')
		w.unmount()
	})

	it('stops for good once the answer meets stopWhen', async () => {
		mockGet
			.mockResolvedValueOnce({ data: { percent: 90, state: 'running' } })
			.mockResolvedValueOnce({ data: { percent: 100, state: 'done' } })
		const w = mountPolling({ stopWhen: { path: 'state', value: 'done' } })
		await settle()
		jest.advanceTimersByTime(3000)
		await settle()
		expect(mockGet).toHaveBeenCalledTimes(2)
		jest.advanceTimersByTime(9000)
		await settle()
		expect(mockGet).toHaveBeenCalledTimes(2)
		w.unmount()
	})

	it('reads the endpoint once per round for widgets that share it', async () => {
		mockGet.mockResolvedValue({ data: { percent: 50, state: 'running' } })
		const a = mountPolling()
		const b = mountPolling()
		await settle()
		mockGet.mockClear()
		jest.advanceTimersByTime(3000)
		await settle()
		expect(mockGet).toHaveBeenCalledTimes(1)
		a.unmount()
		b.unmount()
	})

	it('does not poll without a refreshInterval', async () => {
		mockGet.mockResolvedValue({ data: { percent: 5 } })
		const w = mountPolling({ refreshInterval: undefined })
		await settle()
		jest.advanceTimersByTime(30000)
		await settle()
		expect(mockGet).toHaveBeenCalledTimes(1)
		w.unmount()
	})
})
