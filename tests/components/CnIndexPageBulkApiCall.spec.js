import { showError, showSuccess } from '@nextcloud/dialogs'
/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * An index page runs an `api-call` bulk action over the selected rows: it asks
 * first when the action says `confirm` or wants a reason, runs once per row or
 * once as a batch, and reports the totals.
 *
 * @spec openspec/changes/endpoint-verb-actions/specs/manifest-actions/spec.md#requirement-an-api-call-bulk-action-runs-over-the-selected-rows
 */
import { mount } from '@vue/test-utils'
import CnIndexPage from '../../src/components/CnIndexPage/CnIndexPage.vue'
import { dispatchAction, fetchApiCallPreview } from '../../src/utils/actionsDispatcher.js'

jest.mock('../../src/utils/actionsDispatcher.js', () => ({
	...jest.requireActual('../../src/utils/actionsDispatcher.js'),
	dispatchAction: jest.fn(() => Promise.resolve({ ok: true })),
	fetchApiCallPreview: jest.fn(() => Promise.resolve({ ok: true, data: 'would approve 2' })),
}))

const APPROVE = { id: 'approve', type: 'api-call', label: 'Approve', url: '/apps/x/api/items/{id}/approve', confirm: true }

jest.mock('@nextcloud/dialogs', () => ({ showSuccess: jest.fn(), showError: jest.fn() }))

function mountPage(bulkActions) {
	return mount(CnIndexPage, {
		propsData: {
			title: 'Items',
			schema: { title: 'Item', properties: {} },
			objects: [{ id: 'row-7', status: 'open' }, { id: 'row-8', status: 'open' }],
			pagination: { page: 1, pages: 1, total: 1, limit: 20 },
			bulkActions,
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
					template: '<div class="confirm" :data-reason-label="reasonLabel" :data-reason-required="String(reasonRequired)" />',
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

describe('an index page runs an api-call bulk action', () => {
	beforeEach(() => {
		dispatchAction.mockClear()
		showSuccess.mockClear()
		showError.mockClear()
	})

	it('asks first, then calls once per selected row and reports the count', async () => {
		const w = mountPage([APPROVE])
		w.vm.onBulkAction({ id: 'approve', selectedIds: ['row-7', 'row-8'] })
		await w.vm.$nextTick()

		expect(dispatchAction).not.toHaveBeenCalled()
		expect(w.find('[data-testid="cn-index-bulk-api-call-confirm"]').exists()).toBe(true)

		await w.vm.onBulkApiCallConfirm()

		expect(dispatchAction).toHaveBeenCalledTimes(2)
		expect(dispatchAction.mock.calls.map((c) => c[0].url)).toEqual(['/apps/x/api/items/row-7/approve', '/apps/x/api/items/row-8/approve'])
		expect(showSuccess).toHaveBeenCalledTimes(1)
		expect(showError).not.toHaveBeenCalled()
		// A host that feeds the rows is asked to read them again.
		expect(w.emitted('refresh')).toBeTruthy()
	})

	it('runs at once when the action asks for no confirmation', async () => {
		const w = mountPage([{ ...APPROVE, confirm: false }])
		await w.vm.startBulkApiCall(w.vm.mergedBulkActions[0], ['row-7'])

		expect(dispatchAction).toHaveBeenCalledTimes(1)
		expect(w.find('[data-testid="cn-index-bulk-api-call-confirm"]').exists()).toBe(false)
	})

	it('sends every id in one call when the action says batch', async () => {
		const w = mountPage([{ ...APPROVE, bulk: 'batch', confirm: false, url: '/apps/x/api/items/approve' }])
		await w.vm.startBulkApiCall(w.vm.mergedBulkActions[0], ['row-7', 'row-8'])

		expect(dispatchAction).toHaveBeenCalledTimes(1)
		expect(dispatchAction.mock.calls[0][0].params.ids).toEqual(['row-7', 'row-8'])
	})

	it('reports the failures when a call fails', async () => {
		dispatchAction.mockResolvedValueOnce({ ok: true }).mockResolvedValueOnce({ ok: false })
		const w = mountPage([{ ...APPROVE, confirm: false }])
		await w.vm.startBulkApiCall(w.vm.mergedBulkActions[0], ['row-7', 'row-8'])

		expect(showError).toHaveBeenCalledTimes(1)
		expect(showError.mock.calls[0][0]).toContain('1 succeeded, 1 failed')
	})

	it('previews a batch call with the ids it will send', async () => {
		fetchApiCallPreview.mockClear()
		const all = { ...APPROVE, bulk: 'batch', url: '/apps/x/api/items/approve', preview: { url: '/apps/x/api/items/approve?dryRun=1' } }
		const w = mountPage([all])
		w.vm.onBulkAction({ id: 'approve', selectedIds: ['row-7', 'row-8'] })
		await w.vm.$nextTick()

		expect(fetchApiCallPreview).toHaveBeenCalledTimes(1)
		expect(fetchApiCallPreview.mock.calls[0][0].params.ids).toEqual(['row-7', 'row-8'])
		expect(dispatchAction).not.toHaveBeenCalled()
	})

	it('asks for the reason and sends it with every call', async () => {
		const reject = { ...APPROVE, id: 'reject', label: 'Reject', reason: { label: 'Why', required: true, field: 'comment' } }
		const w = mountPage([reject])
		w.vm.onBulkAction({ id: 'reject', selectedIds: ['row-7', 'row-8'] })
		await w.vm.$nextTick()

		expect(w.find('[data-testid="cn-index-bulk-api-call-confirm"]').attributes('data-reason-label')).toBe('Why')
		await w.vm.onBulkApiCallConfirm({ reason: 'No invoice' })

		expect(dispatchAction.mock.calls.map((c) => c[1].reason)).toEqual(['No invoice', 'No invoice'])
	})

	it('does not read the list again when the action says refresh: false', async () => {
		const w = mountPage([{ ...APPROVE, confirm: false, refresh: false }])
		await w.vm.startBulkApiCall(w.vm.mergedBulkActions[0], ['row-7'])
		expect(dispatchAction).toHaveBeenCalledTimes(1)
		expect(w.emitted('refresh')).toBeFalsy()
	})
})
