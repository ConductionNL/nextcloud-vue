/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The incoming-webhook key is shown once: the save answer carries
 * `webhookSecrets` and no later read does, so the store keeps them from the
 * save until the reader closes the notice, and the next save starts clean.
 */
import axios from '@nextcloud/axios'
import { createPinia, setActivePinia } from 'pinia'
import { useFlowStore } from '../../src/composables/useFlowStore.js'

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: {
		get: jest.fn(),
		post: jest.fn(),
		put: jest.fn(),
		delete: jest.fn(),
	},
}))

jest.mock('@nextcloud/router', () => ({ generateUrl: (u) => u }))

const HOOK = { address: 'https://cloud.example/index.php/apps/openregister/api/flow-hooks/abc', secret: 's3cret' }

describe('useFlowStore — the webhook key from the save answer', () => {
	let store

	beforeEach(() => {
		setActivePinia(createPinia())
		store = useFlowStore()
		jest.clearAllMocks()
		axios.get.mockResolvedValue({ data: { results: [] } })
		store.flow = { ...store.flow, id: 7, name: 'Payments' }
	})

	it('keeps the secrets the save answer issued, keyed by node', async () => {
		axios.put.mockResolvedValueOnce({ data: { id: 7, webhookSecrets: { 'node-1': HOOK } } })

		await store.save()

		expect(store.issuedWebhookSecrets).toEqual({ 'node-1': HOOK })
	})

	it('forgets them when the reader closes the notice', async () => {
		axios.put.mockResolvedValueOnce({ data: { id: 7, webhookSecrets: { 'node-1': HOOK } } })
		await store.save()

		store.dismissWebhookSecrets()

		expect(store.issuedWebhookSecrets).toEqual({})
	})

	it('a save that issued none clears the previous ones', async () => {
		axios.put
			.mockResolvedValueOnce({ data: { id: 7, webhookSecrets: { 'node-1': HOOK } } })
			.mockResolvedValueOnce({ data: { id: 7 } })

		await store.save()
		await store.save()

		expect(store.issuedWebhookSecrets).toEqual({})
	})
})

describe('useFlowStore — the save answer\'s warnings', () => {
	let store

	beforeEach(() => {
		setActivePinia(createPinia())
		store = useFlowStore()
		jest.clearAllMocks()
		axios.get.mockResolvedValue({ data: { results: [] } })
		store.flow = { ...store.flow, id: 7, name: 'Payments' }
	})

	it('shows a dead end the save warned about as the canvas verdict (REQ-FS-010)', async () => {
		const deadEnd = { reason: 'dead-end', node: 'review', message: 'Step review does not continue anywhere.' }
		axios.put.mockResolvedValueOnce({ data: { id: 7, warnings: [deadEnd] } })

		await store.save()

		expect(store.checkResult).toEqual({ valid: true, blocking: [], warnings: [deadEnd] })
	})

	it('a save without warnings leaves no verdict', async () => {
		axios.put.mockResolvedValueOnce({ data: { id: 7, warnings: [] } })

		await store.save()

		expect(store.checkResult).toBeNull()
	})
})
