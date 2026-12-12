/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * confirmCounts: the numbers a confirmation names before a destructive act,
 * such as "Sanne de Vries is on 8 cases and 4 tickets" (board DqContact).
 * An action's `confirmCounts` maps a key to an OpenRegister list
 * (`register`, `schema`, `filter`) or an endpoint (`url`, `params`); each is
 * counted when the confirmation opens and fills `{count.<key>}` in the
 * message. `{object.<path>}` fills from the page's record.
 *
 * @module utils/confirmCounts
 * @spec openspec/specs/manifest-actions/spec.md#requirement-a-confirmation-can-name-what-the-act-touches
 */

import { interpolateActionTarget } from './actionsDispatcher.js'
import { discardResponseBody } from './discardResponseBody.js'
import { buildHeaders, buildQueryString, prefixUrl } from './headers.js'
import { readPath } from './readPath.js'
import { hasUnresolvedTokens, resolveFilterTokens } from './resolveFilterTokens.js'

/**
 * The query parameters of a count, with tokens resolved; null when a token
 * stays unresolved, so nothing is counted against a half-known filter.
 *
 * @param {object} values The declared filter or params.
 * @param {object} tokenCtx The action token context.
 * @return {object|null} Plain query parameters.
 */
function queryOf(values, tokenCtx) {
	const resolved = resolveFilterTokens(values || {}, tokenCtx)
	if (hasUnresolvedTokens(resolved)) {
		return null
	}
	const params = {}
	for (const [key, value] of Object.entries(resolved || {})) {
		if (value !== undefined && value !== null && typeof value !== 'object') {
			params[key] = typeof value === 'boolean' ? String(value) : value
		}
	}
	return params
}

/**
 * The number a list answer stands for: its `total`, else its rows.
 *
 * @param {object|Array|null} data The parsed answer.
 * @return {number|null} The count, or null when the answer holds none.
 */
export function countOfAnswer(data) {
	if (Array.isArray(data)) {
		return data.length
	}
	if (data && typeof data === 'object') {
		if (Number.isFinite(Number(data.total)) && data.total !== null && data.total !== '') {
			return Number(data.total)
		}
		for (const key of ['results', 'items', 'data']) {
			if (Array.isArray(data[key])) {
				return data[key].length
			}
		}
	}
	return null
}

/**
 * Count one declared source.
 *
 * @param {object} source `{ register, schema, filter }` or `{ url, params }`; `zeroWhenMissing: true` counts an unresolved token or a 404 as 0 (nothing can point to a record that has no such key).
 * @param {object} tokenCtx The action token context.
 * @return {Promise<number|null>} The count, or null when it cannot be known.
 */
async function countOne(source, tokenCtx) {
	if (!source || typeof source !== 'object') {
		return null
	}
	const missing = source.zeroWhenMissing === true ? 0 : null
	let url
	if (source.register && source.schema) {
		const params = queryOf(source.filter, tokenCtx)
		if (!params) {
			return missing
		}
		params._limit = 1
		url = `/apps/openregister/api/objects/${encodeURIComponent(source.register)}/${encodeURIComponent(source.schema)}${buildQueryString(params)}`
	} else if (typeof source.url === 'string' && source.url !== '') {
		const params = queryOf(source.params, tokenCtx)
		const path = interpolateActionTarget(source.url, tokenCtx)
		if (!params || !path || path.includes('@')) {
			return missing
		}
		url = `${path}${buildQueryString(params)}`
	} else {
		return null
	}
	try {
		const response = await fetch(prefixUrl(url), { headers: buildHeaders() })
		if (!response.ok) {
			discardResponseBody(response)
			return response.status === 404 ? missing : null
		}
		return countOfAnswer(await response.json())
	} catch {
		return null
	}
}

/**
 * Count every source an action's `confirmCounts` declares, in parallel.
 *
 * @param {object} declared Key to source.
 * @param {object} tokenCtx The action token context.
 * @return {Promise<object>} Key to count; a count that cannot be known is left out.
 * @spec openspec/specs/manifest-actions/spec.md#requirement-a-confirmation-can-name-what-the-act-touches
 */
export async function fetchConfirmCounts(declared, tokenCtx = {}) {
	if (!declared || typeof declared !== 'object') {
		return {}
	}
	const keys = Object.keys(declared)
	const values = await Promise.all(keys.map((key) => countOne(declared[key], tokenCtx)))
	const out = {}
	keys.forEach((key, index) => {
		if (values[index] !== null) {
			out[key] = values[index]
		}
	})
	return out
}

/**
 * Fill `{count.<key>}` and `{object.<path>}` in an already translated
 * confirmation message. Without every count it names, the message falls back
 * to `fallback` (the action's `confirmMessageWithoutCounts`), so a reader is
 * never shown a raw token or a guessed number.
 *
 * @param {string} message The translated message.
 * @param {object} counts Key to count.
 * @param {object} tokenCtx The action token context (`object` is the record).
 * @param {string} [fallback] The translated message to show when a count is missing.
 * @return {string} The message.
 * @spec openspec/specs/manifest-actions/spec.md#requirement-a-confirmation-can-name-what-the-act-touches
 */
export function fillConfirmMessage(message, counts = {}, tokenCtx = {}, fallback = '') {
	if (typeof message !== 'string' || !message.includes('{')) {
		return message
	}
	let missing = false
	const filled = message
		.replace(/\{count\.([A-Za-z0-9_]+)\}/g, (_, key) => {
			if (counts && Number.isFinite(counts[key])) {
				return String(counts[key])
			}
			missing = true
			return ''
		})
		.replace(/\{object\.([A-Za-z0-9_.]+)\}/g, (_, path) => {
			const value = tokenCtx && tokenCtx.object ? readPath(tokenCtx.object, path) : undefined
			if (value === undefined || value === null || typeof value === 'object' || value === '') {
				missing = true
				return ''
			}
			return String(value)
		})
	if (missing && typeof fallback === 'string' && fallback !== '') {
		return fallback
	}
	return filled.replace(/\s{2,}/g, ' ').trim()
}
