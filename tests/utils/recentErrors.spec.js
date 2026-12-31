/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-bug-report-can-carry-recent-errors-and-logs
 */

import { trackedFetch } from '../../src/utils/diagnostics.js'
import {
	applyFailedRequestRecording,
	clearRecentErrors,
	getRecentBrowserErrors,
	getRecentFailedRequests,
	RECENT_ERRORS_LIMIT,
	recordBrowserError,
	recordFailedRequest,
} from '../../src/utils/recentErrors.js'

beforeEach(() => {
	clearRecentErrors()
})

describe('recentErrors', () => {
	it('keeps the path and query keys of a failed request, never the values', () => {
		recordFailedRequest({ method: 'post', url: 'https://cloud.test/apps/x/api/y?token=abc&_limit=5', status: 500, requestId: 'r1' })
		expect(getRecentFailedRequests()).toEqual([
			expect.objectContaining({ method: 'POST', path: '/apps/x/api/y?token&_limit', status: 500, requestId: 'r1' }),
		])
	})

	it('keeps only the newest entries', () => {
		for (let i = 0; i < RECENT_ERRORS_LIMIT + 5; i++) {
			recordBrowserError(`error ${i}`)
		}
		const errors = getRecentBrowserErrors()
		expect(errors).toHaveLength(RECENT_ERRORS_LIMIT)
		expect(errors[0].message).toBe('error 5')
	})

	it('records a failed fetch with its request id, and not a good one', async () => {
		const headers = { get: (name) => (name === 'x-request-id' ? 'req-9' : null) }
		global.fetch = jest.fn()
			.mockResolvedValueOnce({ status: 200, headers })
			.mockResolvedValueOnce({ status: 404, headers })
		await trackedFetch('/apps/x/api/ok', { method: 'GET' })
		await trackedFetch('/apps/x/api/missing', { method: 'DELETE' })
		expect(getRecentFailedRequests()).toEqual([
			expect.objectContaining({ method: 'DELETE', path: '/apps/x/api/missing', status: 404, requestId: 'req-9' }),
		])
	})

	it('records an axios failure through a response interceptor, once per client', async () => {
		let rejected
		const use = jest.fn((ok, fail) => {
			rejected = fail
		})
		const client = { interceptors: { response: { use } } }
		expect(applyFailedRequestRecording(client)).toBe(true)
		expect(applyFailedRequestRecording(client)).toBe(true)
		expect(client.interceptors.response.use).toHaveBeenCalledTimes(1)
		const error = { config: { method: 'get', url: '/apps/x/api/z' }, response: { status: 403, headers: { 'x-request-id': 'req-3' } } }
		await expect(rejected(error)).rejects.toBe(error)
		expect(getRecentFailedRequests()).toEqual([
			expect.objectContaining({ method: 'GET', path: '/apps/x/api/z', status: 403, requestId: 'req-3' }),
		])
	})
})
