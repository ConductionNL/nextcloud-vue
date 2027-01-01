/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * An `api-call` action on a detail or dashboard page asks first when it says
 * `confirm`: the dialog can ask for a reason, which the call sends in its
 * body, and can show a preview, after which the button says Commit.
 *
 * @spec openspec/changes/endpoint-verb-actions/specs/manifest-actions/spec.md#requirement-an-api-call-action-can-ask-for-a-reason
 * @spec openspec/changes/endpoint-verb-actions/specs/manifest-actions/spec.md#requirement-an-api-call-action-can-show-a-preview-before-it-commits
 */

import { mount } from '@vue/test-utils'
import CnActionButtons from '../../src/components/CnActionButtons/CnActionButtons.vue'
import { dispatchAction, fetchApiCallPreview } from '../../src/utils/actionsDispatcher.js'

jest.mock('../../src/utils/actionsDispatcher.js', () => ({
	...jest.requireActual('../../src/utils/actionsDispatcher.js'),
	__esModule: true,
	dispatchAction: jest.fn(() => Promise.resolve({ ok: true })),
	fetchApiCallPreview: jest.fn(() => Promise.resolve({ ok: true, data: { affected: 2 } })),
}))
jest.mock('../../src/utils/visibleWhen.js', () => ({ __esModule: true, evaluateVisibleWhen: jest.fn(() => Promise.resolve(true)) }))
jest.mock('@nextcloud/dialogs', () => ({ __esModule: true, showSuccess: jest.fn(), showError: jest.fn() }))
jest.mock('@nextcloud/event-bus', () => ({ __esModule: true, emit: jest.fn(), subscribe: jest.fn(), unsubscribe: jest.fn() }))

const reject = {
	id: 'reject',
	type: 'api-call',
	label: 'Reject',
	url: '/apps/x/api/items/@objectId/reject',
	confirm: true,
	reason: { label: 'Why', required: true, field: 'comment' },
}

function mountBar(actions) {
	return mount(CnActionButtons, {
		props: { actions, display: 'menu' },
		global: {
			mocks: { $router: { push: jest.fn() } },
			stubs: {
				CnConfirmDialog: {
					props: ['reasonLabel', 'reasonRequired', 'confirmLabel'],
					template: '<div class="confirm" :data-reason-label="reasonLabel" :data-reason-required="String(reasonRequired)" :data-confirm-label="confirmLabel"><slot /></div>',
					methods: { setResult() {} },
				},
			},
		},
	})
}

describe('CnActionButtons api-call confirm', () => {
	beforeEach(() => {
		dispatchAction.mockClear()
		fetchApiCallPreview.mockClear()
	})

	it('asks for the reason the action declares and sends it with the call', async () => {
		const wrapper = mountBar([reject])
		await wrapper.vm.onActionClick(reject)
		await wrapper.vm.$nextTick()

		const dialog = wrapper.find('.confirm')
		expect(dialog.attributes('data-reason-label')).toBe('Why')
		expect(dialog.attributes('data-reason-required')).toBe('true')
		expect(dispatchAction).not.toHaveBeenCalled()

		await wrapper.vm.onConfirmProceed({ reason: 'No invoice' })

		expect(dispatchAction).toHaveBeenCalledTimes(1)
		expect(dispatchAction.mock.calls[0][1].reason).toBe('No invoice')
	})

	it('shows the preview first and labels the button Commit', async () => {
		const approve = { id: 'approve', type: 'api-call', label: 'Approve', url: '/apps/x/api/items/@objectId/approve', confirm: true, preview: { url: '/apps/x/api/items/@objectId/approve?dryRun=1' } }
		const wrapper = mountBar([approve])
		await wrapper.vm.onActionClick(approve)
		await new Promise((resolve) => setTimeout(resolve))
		await wrapper.vm.$nextTick()

		expect(fetchApiCallPreview).toHaveBeenCalledTimes(1)
		expect(wrapper.find('[data-testid="cn-action-buttons-preview"]').text()).toContain('"affected": 2')
		expect(wrapper.find('.confirm').attributes('data-confirm-label')).toBe('Commit')
		expect(dispatchAction).not.toHaveBeenCalled()
	})
})
