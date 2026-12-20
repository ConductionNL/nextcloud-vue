/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The incoming-webhook trigger's own panel shows the address and the key the
 * last save issued for it, once (OrFlowTriggerWebhook board); another step's
 * panel shows nothing.
 *
 * @spec openspec/changes/flow-calendar-and-webhook-triggers/specs/flow-engine/spec.md#requirement-an-incoming-webhook-trigger-starts-a-flow-from-a-signed-call-by-another-system
 */
import { mount } from '@vue/test-utils'
import CnFlowNodeEditModal from '../../src/dialogs/CnFlowNodeEditModal.vue'
import { useFlowStore } from '../../src/composables/useFlowStore.js'

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: {
		get: jest.fn(() => Promise.resolve({ data: { results: [] } })),
		post: jest.fn(() => Promise.resolve({ data: {} })),
		put: jest.fn(() => Promise.resolve({ data: {} })),
		delete: jest.fn(() => Promise.resolve({ data: {} })),
	},
}))

jest.mock('@nextcloud/router', () => ({ generateUrl: (u) => u, generateOcsUrl: (u) => `/ocs/v2.php/${u}` }))

function mountFor(nodeId) {
	const store = useFlowStore()
	store.nodeCatalog = [{ id: 'openregister.trigger-webhook', displayName: 'Incoming webhook', configForm: [] }, { id: 'openregister.end', displayName: 'End', configForm: [] }]
	store.flow = { name: 'Payments', nodes: [{ id: 'hook', type: 'openregister.trigger-webhook', config: {} }, { id: 'end', type: 'openregister.end', config: {} }], edges: [] }
	store.issuedWebhookSecrets = { hook: { address: 'https://cloud.example/index.php/apps/openregister/api/flow-hooks/abc', secret: 's3cret-key' } }
	store.editingNodeId = nodeId
	return mount(CnFlowNodeEditModal, {
		global: {
			stubs: {
				NcDialog: { template: '<div class="dialog"><slot /><slot name="actions" /></div>' },
				NcButton: { template: '<button><slot /></button>' },
			},
		},
	})
}

describe('CnFlowNodeEditModal webhook key', () => {
	it('shows the address and the key in the trigger\'s own panel', () => {
		const w = mountFor('hook')
		expect(w.vm.issuedHook).toEqual({ address: 'https://cloud.example/index.php/apps/openregister/api/flow-hooks/abc', secret: 's3cret-key' })
		expect(w.text()).toContain('s3cret-key')
		expect(w.text()).toContain('/flow-hooks/abc')
	})

	it('shows nothing in another step\'s panel', () => {
		const w = mountFor('end')
		expect(w.vm.issuedHook).toBeNull()
		expect(w.text()).not.toContain('s3cret-key')
	})
})
