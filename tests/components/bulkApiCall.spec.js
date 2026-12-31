// SPDX-License-Identifier: EUPL-1.2
// SPDX-FileCopyrightText: 2026 Conduction B.V.

/**
 * An `api-call` bulk action runs once per selected row, or once with every
 * id when it says `bulk: "batch"`, and counts the calls that went through.
 *
 * @spec openspec/changes/endpoint-verb-actions/specs/manifest-actions/spec.md#requirement-an-api-call-bulk-action-runs-over-the-selected-rows
 */

import { batchActionOf, runBulkApiCall } from '../../src/components/CnIndexPage/bulkApiCall.js'
import { dispatchAction as dispatchSharedAction } from '../../src/utils/actionsDispatcher.js'

jest.mock('../../src/utils/actionsDispatcher.js', () => ({
	dispatchAction: jest.fn(async () => ({ ok: true })),
}))

const approve = { id: 'approve', type: 'api-call', url: '/apps/x/api/items/{id}/approve', payload: { by: 'me' } }
const rows = [{ id: 'a', status: 'open' }, { id: 'b', status: 'open' }, { id: 'c', status: 'open' }]

describe('runBulkApiCall', () => {
	beforeEach(() => {
		dispatchSharedAction.mockReset()
		dispatchSharedAction.mockImplementation(async () => ({ ok: true }))
	})

	it('calls once per selected row, with each row in the url, quietly', async () => {
		const outcome = await runBulkApiCall(approve, rows, { rowKey: 'id' })

		expect(dispatchSharedAction.mock.calls.map((c) => c[0].url)).toEqual([
			'/apps/x/api/items/a/approve',
			'/apps/x/api/items/b/approve',
			'/apps/x/api/items/c/approve',
		])
		expect(dispatchSharedAction.mock.calls[1][1]).toMatchObject({ quiet: true, tokenCtx: { objectId: 'b', object: rows[1] } })
		expect(outcome).toEqual({ succeeded: 3, failed: 0 })
	})

	it('counts the calls that failed', async () => {
		dispatchSharedAction.mockImplementation(async (action) => ({ ok: !action.url.includes('/b/') }))

		expect(await runBulkApiCall(approve, rows)).toEqual({ succeeded: 2, failed: 1 })
	})

	it('makes one call with every id when the action says bulk: batch', async () => {
		const outcome = await runBulkApiCall({ ...approve, url: '/apps/x/api/items/approve', bulk: 'batch' }, rows, { reason: 'Checked' })

		expect(dispatchSharedAction).toHaveBeenCalledTimes(1)
		const [sent, ctx] = dispatchSharedAction.mock.calls[0]
		expect(sent.payload).toEqual({ by: 'me', ids: ['a', 'b', 'c'] })
		expect(ctx).toMatchObject({ quiet: true, reason: 'Checked' })
		expect(outcome).toEqual({ succeeded: 3, failed: 0 })
	})

	it('counts every id as failed when the batch call fails', async () => {
		dispatchSharedAction.mockImplementation(async () => ({ ok: false }))

		expect(await runBulkApiCall({ ...approve, bulk: 'batch' }, rows)).toEqual({ succeeded: 0, failed: 3 })
	})

	it('does nothing for an empty selection', async () => {
		expect(await runBulkApiCall(approve, [])).toEqual({ succeeded: 0, failed: 0 })
		expect(dispatchSharedAction).not.toHaveBeenCalled()
	})
})

describe('batchActionOf', () => {
	it('puts the ids in the payload when the action has one, else in its params', () => {
		expect(batchActionOf({ url: '/a', payload: { mode: 'all' } }, ['1', '2']).payload).toEqual({ mode: 'all', ids: ['1', '2'] })
		expect(batchActionOf({ url: '/a', params: { dry: 1 } }, ['1']).params).toEqual({ dry: 1, ids: ['1'] })
		expect(batchActionOf({ url: '/a' }, ['3']).params).toEqual({ ids: ['3'] })
	})
})
