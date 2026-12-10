/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * batchedTaskCount: inbox counts asked together share ONE request.
 *
 * A quick-filter bar over the `tasks` source asked one count per tab, each a
 * `GET /api/flow-tasks?...&limit=1`, which makes OpenRegister read a page of
 * rows, their subjects and their verbs to answer one integer, all at once into
 * the same php-fpm pool. Every count asked through here in the same task is
 * collected and, when there are two or more, sent as ONE
 * `POST /api/flow-tasks/counts`, which answers each query's inbox total from
 * the same criteria the inbox read uses, for the session user. A count that is
 * alone, an entry the endpoint could not count, and every count of a batch that
 * fails (an OpenRegister without the route included) resolve to `undefined`,
 * which tells the caller to read the figure its own way, as before.
 *
 * @module utils/batchedTaskCount
 * @spec openspec/changes/task-inbox-counts-in-one-request/specs/cn-tasks-entity-source/spec.md#requirement-inbox-counts-asked-together-go-out-as-one-request
 */

import { buildHeaders, prefixUrl } from './headers.js'

/**
 * The batch endpoint.
 *
 * @type {string}
 */
export const FLOW_TASK_COUNTS_URL = '/apps/openregister/api/flow-tasks/counts'

let pending = null

/**
 * Send one collected batch, and settle each caller.
 *
 * @param {Array<{entry: object, resolve: (count: (number|undefined)) => void}>} batch The collected counts.
 * @return {Promise<void>}
 */
async function flush(batch) {
	if (batch.length < 2) {
		batch.forEach(({ resolve }) => resolve(undefined))
		return
	}
	const counts = []
	const slotOf = new Map()
	const slots = batch.map(({ entry }) => {
		const key = JSON.stringify(entry)
		if (!slotOf.has(key)) {
			slotOf.set(key, counts.length)
			counts.push(entry)
		}
		return slotOf.get(key)
	})
	let figures = null
	try {
		const response = await fetch(prefixUrl(FLOW_TASK_COUNTS_URL), {
			method: 'POST',
			headers: buildHeaders(),
			body: JSON.stringify({ counts }),
		})
		if (response.ok) {
			const data = await response.json()
			if (data && Array.isArray(data.results) && data.results.length === counts.length) {
				figures = data.results.map((result) => (result && typeof result.count === 'number' ? result.count : undefined))
			}
		}
	} catch {
		figures = null
	}
	batch.forEach(({ resolve }, index) => resolve(figures === null ? undefined : figures[slots[index]]))
}

/**
 * The inbox total of a query, sharing one request with the other counts asked in the same task.
 *
 * The query is the inbox read's parameters as the store's allowlist built them;
 * `limit` and `offset` are dropped (a total does not depend on them) and every
 * value goes out as a string, as it would in the query string.
 *
 * @param {object} params The inbox query parameters.
 * @return {Promise<number|undefined>} The count, or undefined when the caller must read it itself.
 */
export function batchedTaskCount(params) {
	if (!params || typeof params !== 'object' || Array.isArray(params)) {
		return Promise.resolve(undefined)
	}
	const entry = {}
	for (const [key, value] of Object.entries(params)) {
		if (key === 'limit' || key === 'offset' || value === undefined || value === null) {
			continue
		}
		entry[key] = String(value)
	}
	return new Promise((resolve) => {
		if (pending === null) {
			pending = []
			setTimeout(() => {
				const batch = pending
				pending = null
				flush(batch)
			}, 0)
		}
		pending.push({ entry, resolve })
	})
}
