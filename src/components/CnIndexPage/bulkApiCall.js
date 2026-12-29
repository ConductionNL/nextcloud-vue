// SPDX-License-Identifier: EUPL-1.2
// SPDX-FileCopyrightText: 2026 Conduction B.V.

/**
 * Run an `api-call` bulk action over the selected rows.
 *
 * Per row (the default) the action's url and payload are filled from each
 * row in turn (`{field}` row tokens, `@objectId`, `@object.<field>`), one
 * call per row, run one after another so the endpoint sees them in order.
 * With `bulk: "batch"` it is one call, whose body carries every selected id
 * under `ids`. Calls are quiet: the
 * caller reports one total instead of a toast per call.
 *
 * @module components/CnIndexPage/bulkApiCall
 * @spec openspec/changes/endpoint-verb-actions/specs/manifest-actions/spec.md#requirement-an-api-call-bulk-action-runs-over-the-selected-rows
 */

import { dispatchAction as dispatchSharedAction } from '../../utils/actionsDispatcher.js'

/**
 * Replace `{field}` tokens in a url with the row's values.
 *
 * @param {string} url The action url.
 * @param {object} row The row.
 * @return {string}
 */
function fillRowTokens(url, row) {
	return String(url || '').replace(/\{([^}]+)\}/g, (match, key) => {
		const value = row && row[key]
		return value === undefined || value === null ? match : encodeURIComponent(String(value))
	})
}

/**
 * Run the bulk `api-call` and count how its calls went.
 *
 * @param {object} action The bulk action (`type: "api-call"`, `url`, `bulk?`).
 * @param {Array<object>} rows The selected rows; a row needs at least its id under `rowKey`.
 * @param {{ rowKey?: string, translate?: (text: string) => string, reason?: string }} [ctx] Row key, translate and a confirmed reason.
 * @return {Promise<{ succeeded: number, failed: number }>}
 * @spec openspec/changes/endpoint-verb-actions/specs/manifest-actions/spec.md#requirement-an-api-call-bulk-action-runs-over-the-selected-rows
 */
export async function runBulkApiCall(action, rows, ctx = {}) {
	const rowKey = ctx.rowKey || 'id'
	const list = Array.isArray(rows) ? rows.filter((row) => row && row[rowKey] !== undefined) : []
	if (list.length === 0) {
		return { succeeded: 0, failed: 0 }
	}
	const base = { ...action, refresh: false }
	const shared = { translate: ctx.translate, reason: ctx.reason, quiet: true }

	if (action.bulk === 'batch') {
		const ids = list.map((row) => row[rowKey])
		const hasPayload = action.payload && typeof action.payload === 'object' && !Array.isArray(action.payload)
		const outcome = await dispatchSharedAction(
			hasPayload ? { ...base, payload: { ...action.payload, ids } } : { ...base, params: { ...(action.params || {}), ids } },
			{ ...shared, tokenCtx: {} },
		)
		return outcome && outcome.ok ? { succeeded: ids.length, failed: 0 } : { succeeded: 0, failed: ids.length }
	}

	let succeeded = 0
	let failed = 0
	for (const row of list) {
		const outcome = await dispatchSharedAction(
			{ ...base, url: fillRowTokens(action.url, row) },
			{ ...shared, tokenCtx: { objectId: row[rowKey], object: row } },
		)
		if (outcome && outcome.ok) {
			succeeded++
		} else {
			failed++
		}
	}
	return { succeeded, failed }
}
