// SPDX-License-Identifier: EUPL-1.2
// SPDX-FileCopyrightText: 2026 Conduction B.V.

/**
 * A row action of `type: "api-call"` with `confirm: true` asks the page to
 * confirm first and calls the endpoint only when the page runs it.
 *
 * @spec openspec/changes/endpoint-verb-actions/specs/manifest-actions/spec.md#requirement-an-api-call-row-action-confirms-before-it-calls
 */

import { resolveActionHandler } from '../../src/components/CnIndexPage/manifestActionDispatch.js'
import { dispatchAction as dispatchSharedAction } from '../../src/utils/actionsDispatcher.js'

jest.mock('../../src/utils/actionsDispatcher.js', () => ({
	...jest.requireActual('../../src/utils/actionsDispatcher.js'),
	dispatchAction: jest.fn(async () => ({ ok: true })),
}))

const approve = { id: 'approve', type: 'api-call', url: '/apps/x/api/items/{id}/approve', confirm: true }

describe('manifestActionDispatch — api-call row action with confirm', () => {
	beforeEach(() => dispatchSharedAction.mockClear())

	it('asks the page to confirm and sends nothing until the page runs it', async () => {
		const refresh = jest.fn(async () => {})
		const confirm = jest.fn()
		const fn = resolveActionHandler(approve, { router: {}, rowKey: 'id', customComponents: {}, refresh, confirm })

		fn({ id: 'row-7', status: 'open' })

		expect(confirm).toHaveBeenCalledTimes(1)
		const [action, row, run] = confirm.mock.calls[0]
		expect(action).toBe(approve)
		expect(row).toEqual({ id: 'row-7', status: 'open' })
		expect(dispatchSharedAction).not.toHaveBeenCalled()

		const outcome = await run()

		expect(outcome).toEqual({ ok: true })
		expect(dispatchSharedAction).toHaveBeenCalledTimes(1)
		expect(dispatchSharedAction.mock.calls[0][0].url).toBe('/apps/x/api/items/row-7/approve')
		expect(refresh).toHaveBeenCalledTimes(1)
	})

	it('calls at once when the action does not ask for a confirmation', async () => {
		const confirm = jest.fn()
		const fn = resolveActionHandler({ ...approve, confirm: false }, { router: {}, rowKey: 'id', customComponents: {}, confirm })

		await fn({ id: 'row-7' })

		expect(confirm).not.toHaveBeenCalled()
		expect(dispatchSharedAction).toHaveBeenCalledTimes(1)
	})

	it('passes the reason the page collected to the call', async () => {
		const confirm = jest.fn()
		const reject = { ...approve, id: 'reject', reason: { label: 'Reason', required: true, field: 'comment' } }
		const fn = resolveActionHandler(reject, { router: {}, rowKey: 'id', customComponents: {}, confirm })

		fn({ id: 'row-7' })
		await confirm.mock.calls[0][2]({ reason: 'Missing invoice' })

		expect(dispatchSharedAction).toHaveBeenCalledTimes(1)
		expect(dispatchSharedAction.mock.calls[0][1].reason).toBe('Missing invoice')
	})
})
