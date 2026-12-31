/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * A short in-memory history of what went wrong on this page: the last failed
 * requests (method, cleaned path, status, request id) and the last browser
 * errors. The issue report dialog offers them as "Errors and logs". Nothing
 * here leaves the browser on its own, and no request or response body, header
 * value or query value is kept.
 *
 * @module utils/recentErrors
 * @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-bug-report-can-carry-recent-errors-and-logs
 */

import { cleanDiagnosticPath } from './diagnostics.js'

/** How many entries of each kind are kept. */
export const RECENT_ERRORS_LIMIT = 10

const failedRequests = []
const browserErrors = []
let captureInstalled = false

/**
 * Keep the newest `RECENT_ERRORS_LIMIT` entries of a list.
 *
 * @param {Array<object>} list The list.
 * @param {object} entry The new entry.
 */
function push(list, entry) {
	list.push(entry)
	if (list.length > RECENT_ERRORS_LIMIT) {
		list.splice(0, list.length - RECENT_ERRORS_LIMIT)
	}
}

/**
 * Read the request id Nextcloud answers with, from a fetch or axios response.
 *
 * @param {object|null} response The response.
 * @return {string} The id, or ''.
 * @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-bug-report-can-carry-recent-errors-and-logs
 */
export function requestIdOf(response) {
	if (!response || !response.headers) {
		return ''
	}
	const headers = response.headers
	try {
		if (typeof headers.get === 'function') {
			return String(headers.get('x-request-id') || '')
		}
		return String(headers['x-request-id'] || headers['X-Request-Id'] || '')
	} catch {
		return ''
	}
}

/**
 * Remember a failed request (status 0 for a network failure, else 400+).
 *
 * @param {object} request The request.
 * @param {string} [request.method] HTTP method.
 * @param {string} request.url The URL; only its path and query keys are kept.
 * @param {number} [request.status] HTTP status, 0 when none came back.
 * @param {string} [request.requestId] Nextcloud's `X-Request-Id`.
 * @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-bug-report-can-carry-recent-errors-and-logs
 */
export function recordFailedRequest({ method = 'GET', url = '', status = 0, requestId = '' } = {}) {
	push(failedRequests, {
		at: Date.now(),
		method: String(method || 'GET').toUpperCase(),
		path: cleanDiagnosticPath(url || ''),
		status: Number(status) || 0,
		requestId: String(requestId || ''),
	})
}

/**
 * Remember a browser error.
 *
 * @param {string} message The error message.
 * @param {string} [source] Where it came from (`window`, `promise`, a component name).
 * @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-bug-report-can-carry-recent-errors-and-logs
 */
export function recordBrowserError(message, source = 'window') {
	push(browserErrors, {
		at: Date.now(),
		message: String(message || '').slice(0, 500),
		source: String(source || ''),
	})
}

/**
 * @return {Array<{at: number, method: string, path: string, status: number, requestId: string}>} Oldest first.
 *
 * @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-bug-report-can-carry-recent-errors-and-logs
 */
export function getRecentFailedRequests() {
	return failedRequests.map((entry) => ({ ...entry }))
}

/**
 * @return {Array<{at: number, message: string, source: string}>} Oldest first.
 *
 * @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-bug-report-can-carry-recent-errors-and-logs
 */
export function getRecentBrowserErrors() {
	return browserErrors.map((entry) => ({ ...entry }))
}

/**
 * Forget everything recorded.
 *
 * @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-bug-report-can-carry-recent-errors-and-logs
 */
export function clearRecentErrors() {
	failedRequests.length = 0
	browserErrors.length = 0
}

/**
 * Listen for uncaught errors and unhandled promise rejections on `window`.
 * Idempotent.
 *
 * @param {Window} [target] The window to listen on.
 * @return {boolean} Whether the listeners are installed.
 * @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-bug-report-can-carry-recent-errors-and-logs
 */
export function installBrowserErrorCapture(target = typeof window !== 'undefined' ? window : null) {
	if (captureInstalled) {
		return true
	}
	if (!target || typeof target.addEventListener !== 'function') {
		return false
	}
	target.addEventListener('error', (event) => {
		const error = event && event.error
		recordBrowserError((error && error.message) || (event && event.message) || 'Error', 'window')
	})
	target.addEventListener('unhandledrejection', (event) => {
		const reason = event && event.reason
		recordBrowserError((reason && reason.message) || String(reason), 'promise')
	})
	captureInstalled = true
	return true
}

/**
 * Record the failed requests of an axios client with a response interceptor.
 * Installed once per client.
 *
 * @param {object} client The axios instance.
 * @return {boolean} Whether the client records its failures.
 * @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-bug-report-can-carry-recent-errors-and-logs
 */
export function applyFailedRequestRecording(client) {
	const interceptors = client && client.interceptors && client.interceptors.response
	if (!interceptors || typeof interceptors.use !== 'function') {
		return false
	}
	if (client.__cnFailedRequestRecording === true) {
		return true
	}
	interceptors.use(undefined, (error) => {
		const config = (error && error.config) || {}
		const response = error && error.response
		if (!(error && error.__CANCEL__) && (error && error.code) !== 'ERR_CANCELED') {
			recordFailedRequest({
				method: config.method,
				url: config.url,
				status: response ? response.status : 0,
				requestId: requestIdOf(response),
			})
		}
		return Promise.reject(error)
	})
	Object.defineProperty(client, '__cnFailedRequestRecording', { value: true, enumerable: false })
	return true
}
