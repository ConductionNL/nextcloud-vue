// SPDX-License-Identifier: EUPL-1.2
// SPDX-FileCopyrightText: 2026 Conduction B.V.

/**
 * An api-call that asks for a reason or shows a preview opens the confirm
 * dialog even without `confirm: true`: only the dialog can ask or show it.
 *
 * @spec openspec/changes/endpoint-verb-actions/specs/manifest-actions/spec.md#requirement-an-api-call-action-can-ask-for-a-reason
 * @spec openspec/changes/endpoint-verb-actions/specs/manifest-actions/spec.md#requirement-an-api-call-action-can-show-a-preview-before-it-commits
 */

import { resolveActionHandler } from '../../src/components/CnIndexPage/manifestActionDispatch.js'
import { dispatchAction as dispatchSharedAction } from '../../src/utils/actionsDispatcher.js'
import { asksBeforeRunning } from '../../src/utils/asksBeforeRunning.js'

jest.mock('../../src/utils/actionsDispatcher.js', () => ({
	...jest.requireActual('../../src/utils/actionsDispatcher.js'),
	dispatchAction: jest.fn(async () => ({ ok: true })),
}))

describe('asksBeforeRunning', () => {
	it('asks for confirm: true on any action type', () => {
		expect(asksBeforeRunning({ type: 'api-call', confirm: true })).toBe(true)
		expect(asksBeforeRunning({ type: 'navigate', confirm: true })).toBe(true)
	})

	it('asks for an api-call with a reason or a preview', () => {
		expect(asksBeforeRunning({ type: 'api-call', reason: { label: 'Reason', required: true, field: 'comment' } })).toBe(true)
		expect(asksBeforeRunning({ type: 'api-call', reason: true })).toBe(true)
		expect(asksBeforeRunning({ type: 'api-call', preview: { url: '/apps/x/api/items/@objectId/approve?dryRun=1' } })).toBe(true)
	})

	it('runs at once otherwise, and a reason on another type does not count', () => {
		expect(asksBeforeRunning({ type: 'api-call', url: '/x' })).toBe(false)
		expect(asksBeforeRunning({ type: 'api-call', preview: {} })).toBe(false)
		expect(asksBeforeRunning({ type: 'transition', reason: true })).toBe(false)
		expect(asksBeforeRunning(null)).toBe(false)
	})
})

describe('manifestActionDispatch — a row api-call with only a reason', () => {
	beforeEach(() => dispatchSharedAction.mockClear())

	it('asks the page first and sends the reason the page collected', async () => {
		const reject = { id: 'reject', type: 'api-call', url: '/apps/x/api/items/{id}/reject', reason: { label: 'Reason', required: true, field: 'comment' } }
		const confirm = jest.fn()
		const fn = resolveActionHandler(reject, { router: {}, rowKey: 'id', customComponents: {}, refresh: jest.fn(async () => {}), confirm })

		fn({ id: 'row-3' })

		expect(confirm).toHaveBeenCalledTimes(1)
		expect(dispatchSharedAction).not.toHaveBeenCalled()

		await confirm.mock.calls[0][2]({ reason: 'Incomplete' })

		expect(dispatchSharedAction).toHaveBeenCalledTimes(1)
		expect(dispatchSharedAction.mock.calls[0][1].reason).toBe('Incomplete')
	})
})
