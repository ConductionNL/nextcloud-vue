/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * An index page asks before it runs an `api-call` row action that says
 * `confirm`, and sends the call only after the confirmation.
 *
 * @spec openspec/changes/endpoint-verb-actions/specs/manifest-actions/spec.md#requirement-an-api-call-row-action-confirms-before-it-calls
 */
import { mount } from '@vue/test-utils'
import CnIndexPage from '../../src/components/CnIndexPage/CnIndexPage.vue'
import { dispatchAction, fetchApiCallPreview } from '../../src/utils/actionsDispatcher.js'

jest.mock('../../src/utils/actionsDispatcher.js', () => ({
	...jest.requireActual('../../src/utils/actionsDispatcher.js'),
	dispatchAction: jest.fn(() => Promise.resolve({ ok: true })),
	fetchApiCallPreview: jest.fn(() => Promise.resolve({ ok: true, data: { affected: 3 } })),
}))

const APPROVE = { id: 'approve', type: 'api-call', label: 'Approve', url: '/apps/x/api/items/{id}/approve', confirm: true }

function mountPage(actions) {
	return mount(CnIndexPage, {
		propsData: {
			title: 'Items',
			schema: { title: 'Item', properties: {} },
			objects: [{ id: 'row-7', status: 'open' }],
			pagination: { page: 1, pages: 1, total: 1, limit: 20 },
			actions,
		},
		global: {
			provide: { cnLook: 'board', cnTranslate: (key) => key },
			mocks: { $router: { push: jest.fn() }, $route: { query: {}, name: 'Items' } },
			stubs: {
				CnActionsBar: true,
				CnSavedViewsControl: true,
				CnBuildiqEditButton: true,
				CnConfirmDialog: {
					name: 'CnConfirmDialog',
					props: ['reasonLabel', 'reasonRequired'],
					template: '<div class="confirm" :data-reason-label="reasonLabel" :data-reason-required="String(reasonRequired)" :data-confirm-label="$attrs.confirmLabel"><slot /></div>',
					methods: { setResult: jest.fn() },
				},
				CnDataTable: true,
				CnCardGrid: true,
				CnPagination: true,
				CnContextMenu: true,
				CnRowActions: true,
				CnIndexSidebar: true,
			},
		},
	})
}

function rowHandler(w, id) {
	return w.vm.mergedActions.find((a) => a.id === id).handler
}

describe('an index page confirms an api-call row action', () => {
	beforeEach(() => dispatchAction.mockClear())

	it('opens the confirm dialog and calls only after the confirmation', async () => {
		const w = mountPage([APPROVE])
		rowHandler(w, 'approve')({ id: 'row-7', status: 'open' })
		await w.vm.$nextTick()

		expect(dispatchAction).not.toHaveBeenCalled()
		expect(w.find('[data-testid="cn-index-row-api-call-confirm"]').exists()).toBe(true)

		await w.vm.onRowApiCallConfirm()

		expect(dispatchAction).toHaveBeenCalledTimes(1)
		expect(dispatchAction.mock.calls[0][0].url).toBe('/apps/x/api/items/row-7/approve')
		expect(w.emitted('refresh')).toBeTruthy()
	})

	it('calls at once when the row action does not ask for a confirmation', async () => {
		const w = mountPage([{ ...APPROVE, confirm: false }])
		await rowHandler(w, 'approve')({ id: 'row-7' })
		await w.vm.$nextTick()

		expect(dispatchAction).toHaveBeenCalledTimes(1)
		expect(w.find('[data-testid="cn-index-row-api-call-confirm"]').exists()).toBe(false)
	})

	it('asks for the reason a rejection declares and sends it in the body', async () => {
		const reject = { ...APPROVE, id: 'reject', label: 'Reject', url: '/apps/x/api/items/{id}/reject', reason: { label: 'Why', required: true, field: 'comment' } }
		const w = mountPage([reject])
		rowHandler(w, 'reject')({ id: 'row-7', status: 'open' })
		await w.vm.$nextTick()

		const dialog = w.find('[data-testid="cn-index-row-api-call-confirm"]')
		expect(dialog.attributes('data-reason-label')).toBe('Why')
		expect(dialog.attributes('data-reason-required')).toBe('true')

		await w.vm.onRowApiCallConfirm({ reason: 'Missing invoice' })

		expect(dispatchAction).toHaveBeenCalledTimes(1)
		expect(dispatchAction.mock.calls[0][1].reason).toBe('Missing invoice')
	})

	it('shows no reason field for an action without one', async () => {
		const w = mountPage([APPROVE])
		rowHandler(w, 'approve')({ id: 'row-7' })
		await w.vm.$nextTick()

		expect(w.find('[data-testid="cn-index-row-api-call-confirm"]').attributes('data-reason-label')).toBe('')
	})

	it('shows the preview first and calls only after Commit', async () => {
		const w = mountPage([{ ...APPROVE, preview: { url: '/apps/x/api/items/{id}/approve?dryRun=1' } }])
		rowHandler(w, 'approve')({ id: 'row-7', status: 'open' })
		await new Promise((resolve) => setTimeout(resolve))
		await w.vm.$nextTick()

		expect(fetchApiCallPreview).toHaveBeenCalledTimes(1)
		expect(dispatchAction).not.toHaveBeenCalled()
		expect(w.find('[data-testid="cn-index-api-call-preview"]').text()).toContain('"affected": 3')
		expect(w.find('[data-testid="cn-index-row-api-call-confirm"]').attributes('data-confirm-label')).toBe('Commit')

		await w.vm.onRowApiCallConfirm()

		expect(dispatchAction).toHaveBeenCalledTimes(1)
	})
})
