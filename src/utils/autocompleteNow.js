/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * autocompleteNow: one core autocomplete request sent in the calling task.
 *
 * axios sends a request only after its interceptor chain has run through
 * several microtasks, so a lookup started while Vue flushes an update goes
 * out after that whole render. `fetch` hands the request to the browser at
 * once, so a lookup started before a long render runs beside it.
 *
 * @module utils/autocompleteNow
 */

import { getRequestToken } from '@nextcloud/auth'
import { generateOcsUrl } from '@nextcloud/router'

/**
 * Ask core autocomplete for one search term and one share type, now.
 *
 * @param {string} search The search term.
 * @param {number} shareType 0 for users, 1 for groups.
 * @param {number} [limit] Max results (default 25).
 * @return {Promise<Array<object>>} The suggestions; rejects on a network or HTTP error.
 */
export function fetchAutocompleteNow(search, shareType, limit = 25) {
	if (typeof fetch !== 'function') {
		return Promise.reject(new Error('fetch is not available'))
	}
	const query = new URLSearchParams({
		search: String(search || ''),
		itemType: ' ',
		itemId: ' ',
		'shareTypes[]': String(shareType),
		limit: String(limit),
	})
	const headers = { 'OCS-APIRequest': 'true', Accept: 'application/json' }
	try {
		const token = getRequestToken()
		if (token) {
			headers.requesttoken = token
		}
	} catch {
		// No token outside a Nextcloud page; the request goes without it.
	}
	let request
	try {
		request = fetch(`${generateOcsUrl('core/autocomplete/get')}?${query.toString()}`, { method: 'GET', headers, credentials: 'same-origin' })
	} catch (error) {
		return Promise.reject(error)
	}
	return Promise.resolve(request).then((response) => {
		if (!response || !response.ok) {
			throw new Error(`autocomplete answered ${response ? response.status : 'nothing'}`)
		}
		return response.json()
	}).then((body) => {
		const data = body && body.ocs ? body.ocs.data : body
		return Array.isArray(data) ? data : []
	})
}
