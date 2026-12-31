/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * An `api-call` action with `preview: { url }` asks the preview endpoint what
 * the call would do (a GET with the resolved body as the query string) and
 * never sends the real call itself.
 *
 * @spec openspec/changes/endpoint-verb-actions/specs/manifest-actions/spec.md#requirement-an-api-call-action-can-show-a-preview-before-it-commits
 */

import axios from '@nextcloud/axios'
import { fetchApiCallPreview } from '../../src/utils/actionsDispatcher.js'

jest.mock('@nextcloud/event-bus', () => ({ emit: jest.fn(), subscribe: jest.fn(), unsubscribe: jest.fn() }))
jest.mock('@nextcloud/dialogs', () => ({ __esModule: true, showSuccess: jest.fn(), showError: jest.fn() }))
jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { post: jest.fn(), get: jest.fn() },
}))
jest.mock('@nextcloud/router', () => ({ __esModule: true, generateUrl: jest.fn((p) => `/nc${p}`) }))

const approve = {
	id: 'approve',
	type: 'api-call',
	url: '/apps/x/api/items/@objectId/approve',
	payload: { id: '@objectId' },
	preview: { url: '/apps/x/api/items/@objectId/approve?dryRun=1' },
}

describe('fetchApiCallPreview', () => {
	beforeEach(() => {
		axios.get.mockReset()
		axios.post.mockReset()
	})

	it('reads the preview with a GET and sends no real call', async () => {
		axios.get.mockResolvedValue({ data: { affected: 3 } })

		const outcome = await fetchApiCallPreview(approve, { tokenCtx: { objectId: '7' } })

		expect(axios.get).toHaveBeenCalledWith('/nc/apps/x/api/items/7/approve?dryRun=1', { params: { id: '7' } })
		expect(axios.post).not.toHaveBeenCalled()
		expect(outcome).toEqual({ ok: true, data: { affected: 3 } })
	})

	it('fails without a call when the action has no preview url', async () => {
		const outcome = await fetchApiCallPreview({ ...approve, preview: {} }, { tokenCtx: { objectId: '7' } })

		expect(outcome.ok).toBe(false)
		expect(axios.get).not.toHaveBeenCalled()
	})

	it('reports a failed preview', async () => {
		axios.get.mockRejectedValue(new Error('boom'))

		const outcome = await fetchApiCallPreview(approve, { tokenCtx: { objectId: '7' } })

		expect(outcome.ok).toBe(false)
	})
})
