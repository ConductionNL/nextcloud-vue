/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The node and event catalogues load once per store, not on every load() (#609).
 */
import axios from '@nextcloud/axios'
import { createPinia, setActivePinia } from 'pinia'
import { useFlowStore } from '../../src/composables/useFlowStore.js'

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() },
}))

jest.mock('@nextcloud/router', () => ({ generateUrl: (u) => u }))

const NODE_URL = '/apps/openregister/api/flow/node-catalog'
const EVENT_URL = '/apps/openregister/api/flow/event-catalog'

/**
 * How often a url was requested.
 *
 * @param {string} url The url
 * @return {number} The call count
 */
function callsTo(url) {
	return axios.get.mock.calls.filter(([u]) => u === url).length
}

describe('useFlowStore catalogues (#609)', () => {
	beforeEach(() => {
		setActivePinia(createPinia())
		axios.get.mockReset()
		axios.get.mockImplementation((url) => Promise.resolve({ data: { results: [{ id: url }] } }))
	})

	it('loads each catalogue once for repeated calls', async () => {
		const store = useFlowStore()
		await Promise.all([store.loadNodeCatalog(), store.loadNodeCatalog(), store.loadEventCatalog()])
		await store.loadNodeCatalog()
		await store.loadEventCatalog()
		expect(callsTo(NODE_URL)).toBe(1)
		expect(callsTo(EVENT_URL)).toBe(1)
		expect(store.nodeCatalog).toEqual([{ id: NODE_URL }])
	})

	it('reloads when forced', async () => {
		const store = useFlowStore()
		await store.loadNodeCatalog()
		await store.loadNodeCatalog({ force: true })
		expect(callsTo(NODE_URL)).toBe(2)
	})

	it('asks again after a failed load', async () => {
		const store = useFlowStore()
		jest.spyOn(console, 'error').mockImplementation(() => {})
		axios.get.mockImplementationOnce(() => Promise.reject(new Error('down')))
		await store.loadNodeCatalog()
		expect(store.nodeCatalog).toEqual([])
		await store.loadNodeCatalog()
		expect(callsTo(NODE_URL)).toBe(2)
		expect(store.nodeCatalog).toEqual([{ id: NODE_URL }])
	})
})
