/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * An `api-call` action with `reason: { field }` sends the reason the confirm
 * dialog collected in its body under `field`, as typed: text that looks
 * like a token is not resolved.
 *
 * @spec openspec/changes/endpoint-verb-actions/specs/manifest-actions/spec.md#requirement-an-api-call-action-can-ask-for-a-reason
 */

import axios from '@nextcloud/axios'
import { dispatchAction } from '../../src/utils/actionsDispatcher.js'

jest.mock('@nextcloud/event-bus', () => ({ emit: jest.fn(), subscribe: jest.fn(), unsubscribe: jest.fn() }))
jest.mock('@nextcloud/dialogs', () => ({ __esModule: true, showSuccess: jest.fn(), showError: jest.fn() }))
jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { post: jest.fn(), put: jest.fn(), patch: jest.fn(), get: jest.fn(), delete: jest.fn() },
}))
jest.mock('@nextcloud/router', () => ({ __esModule: true, generateUrl: jest.fn((p) => `/nc${p}`) }))

const reject = {
	id: 'reject',
	type: 'api-call',
	url: '/apps/x/api/items/@objectId/reject',
	payload: { decision: 'rejected', id: '@objectId' },
	reason: { label: 'Reason', required: true, field: 'comment' },
	refresh: false,
}

describe('dispatchAction — api-call reason', () => {
	beforeEach(() => {
		axios.post.mockReset()
		axios.post.mockResolvedValue({ data: {} })
	})

	it('puts the reason in the body under its field, beside the resolved payload', async () => {
		await dispatchAction(reject, { tokenCtx: { objectId: '7' }, reason: 'Missing invoice' })

		expect(axios.post).toHaveBeenCalledWith('/nc/apps/x/api/items/7/reject', {
			decision: 'rejected',
			id: '7',
			comment: 'Missing invoice',
		})
	})

	it('sends a reason that looks like a token as typed', async () => {
		await dispatchAction(reject, { tokenCtx: { objectId: '7' }, reason: '@objectId is wrong' })

		expect(axios.post.mock.calls[0][1].comment).toBe('@objectId is wrong')
	})

	it('adds no field when no reason was collected', async () => {
		await dispatchAction(reject, { tokenCtx: { objectId: '7' } })

		expect(axios.post.mock.calls[0][1]).toEqual({ decision: 'rejected', id: '7' })
	})

	it('ignores a reason for an action that declares none', async () => {
		const { reason, ...plain } = reject
		await dispatchAction(plain, { tokenCtx: { objectId: '7' }, reason: 'stray' })

		expect(reason.field).toBe('comment')
		expect(axios.post.mock.calls[0][1]).toEqual({ decision: 'rejected', id: '7' })
	})

	it('does not change the action payload it was given', async () => {
		await dispatchAction(reject, { tokenCtx: { objectId: '7' }, reason: 'Missing invoice' })

		expect(reject.payload).toEqual({ decision: 'rejected', id: '@objectId' })
	})

	it('sends the reason as `reason` when the action does not name a field', async () => {
		await dispatchAction({ ...reject, reason: true }, { tokenCtx: { objectId: '7' }, reason: 'Late' })

		expect(axios.post.mock.calls[0][1]).toEqual({ decision: 'rejected', id: '7', reason: 'Late' })
	})

	it('shows no toast for a quiet call', async () => {
		const { showSuccess } = jest.requireMock('@nextcloud/dialogs')
		showSuccess.mockClear()
		await dispatchAction(reject, { tokenCtx: { objectId: '7' }, quiet: true })

		expect(axios.post).toHaveBeenCalledTimes(1)
		expect(showSuccess).not.toHaveBeenCalled()
	})
})
