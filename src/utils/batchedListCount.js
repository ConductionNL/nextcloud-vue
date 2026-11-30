/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * batchedListCount: count tiles that mount together share ONE request.
 *
 * A dashboard of stat tiles asked one count per tile, each its own request
 * into the same php-fpm pool at once. Every count asked through here in the
 * same task is collected and, when there are two or more, sent as ONE
 * `POST /api/objects/counts` (the batch endpoint counts each filter with the
 * same search the list endpoint runs). A count that is alone, a count the
 * endpoint withholds, and every count of a batch that fails resolve to
 * `undefined`, which tells the caller to read the figure its own way, as
 * before.
 *
 * @module utils/batchedListCount
 * @spec openspec/changes/list-counts-in-one-request/specs/index-page/spec.md#requirement-list-counts-go-out-as-one-request
 */

import { countFilterParams, fetchListTotal } from './fetchFilterCounts.js'
import { buildHeaders, prefixUrl } from './headers.js'
import { resolveFilterTokens } from './resolveFilterTokens.js'

let pending = null

/**
 * Whether a resolved filter can be counted in a batch: every value is a
 * scalar, null, a list of scalars, or an operator map of those, and no
 * string is a token the client did not resolve (`@me`, `@today`).
 *
 * @param {object} filter The resolved filter map.
 * @return {boolean} True when the filter can go out in a batch.
 */
export function isBatchableFilter(filter) {
	if (!filter || typeof filter !== 'object' || Array.isArray(filter)) {
		return false
	}
	const plain = (value) => value === null
		|| typeof value === 'number'
		|| typeof value === 'boolean'
		|| (typeof value === 'string' && value.charAt(0) !== '@')
	const listOrPlain = (value) => plain(value) || (Array.isArray(value) && value.every(plain))
	return Object.values(filter).every((value) => listOrPlain(value)
		|| (value && typeof value === 'object' && !Array.isArray(value) && Object.values(value).every(listOrPlain)))
}

/**
 * Send one collected batch, and settle each caller.
 *
 * @param {Array<{entry: object, resolve: Function}>} batch The collected counts.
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
		const response = await fetch(prefixUrl('/apps/openregister/api/objects/counts'), {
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
 * Count the records of a register/schema that a resolved filter matches,
 * sharing one request with the other counts asked in the same task.
 *
 * @param {string|number} register The register (slug or id).
 * @param {string|number} schema The schema (slug or id).
 * @param {object} filter The resolved filter map (see `isBatchableFilter`).
 * @return {Promise<number|undefined>} The count, or undefined when the caller must read it itself.
 */
export function batchedListCount(register, schema, filter) {
	if (!register || !schema || !isBatchableFilter(filter)) {
		return Promise.resolve(undefined)
	}
	const entry = { register, schema, filter: countFilterParams(filter) }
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

/**
 * The total of a list, read through the shared count batch when it can be.
 *
 * Resolves the filter's tokens with `ctx` and asks {@link batchedListCount}
 * first, so the counts asked in the same task (by every widget instance on
 * the page) go out as one `POST /api/objects/counts`, identical ones once.
 * A count the batch cannot answer is read as before, with its own one-record
 * list request ({@link fetchListTotal}), whose errors it keeps.
 *
 * @param {string} register The register slug.
 * @param {string} schema The schema slug.
 * @param {object} filter The filter map (may carry tokens).
 * @param {object} [ctx] Token-resolution context for the filter.
 * @return {Promise<number|null>} The total, or null when the list answer carries none.
 * @spec openspec/changes/list-counts-in-one-request/specs/index-page/spec.md#requirement-list-counts-go-out-as-one-request
 */
export async function sharedListTotal(register, schema, filter, ctx) {
	const resolved = resolveFilterTokens(filter || {}, ctx || {})
	const count = await batchedListCount(register, schema, resolved)
	if (count !== undefined) {
		return count
	}
	return fetchListTotal(register, schema, filter || {}, ctx)
}
