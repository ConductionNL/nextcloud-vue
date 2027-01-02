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
 * same search the list endpoint runs). A count that is alone and every count
 * of a batch that fails resolve to `undefined`, which tells the caller to read
 * the figure its own way, as before. A count the endpoint withholds
 * (`count: null`: the register or schema is unknown or not readable) rejects,
 * as the caller's own read of it would.
 *
 * @module utils/batchedListCount
 * @spec openspec/changes/archive/2026-12-05-list-counts-in-one-request/specs/index-page/spec.md#requirement-list-counts-go-out-as-one-request
 */

import { countAnswers, countInFlight, countKey, settledFigure, trackCounts } from './countsInFlight.js'
import { countFilterParams, fetchListTotal, fetchListTotals } from './fetchFilterCounts.js'
import { buildHeaders, prefixUrl } from './headers.js'
import { resolveFilterTokens } from './resolveFilterTokens.js'

let pending = null

/** What a withheld count settles to inside a batch. */
const WITHHELD = Symbol('withheld')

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
 * A batch result as a figure: its count, WITHHELD for `count: null`, else
 * undefined.
 *
 * @param {object} result One entry of the batch answer's `results`.
 * @return {number|symbol|undefined} The figure.
 * @spec openspec/specs/stat-widget/spec.md#requirement-a-count-the-batch-withholds-is-not-asked-again
 */
function figureOf(result) {
	if (result && typeof result.count === 'number') {
		return result.count
	}
	return result && result.count === null ? WITHHELD : undefined
}

/**
 * Send one collected batch, and settle each caller.
 *
 * @param {Array<{entry: object, resolve: Function, reject: Function}>} batch The collected counts.
 * @return {Promise<void>}
 * @spec openspec/specs/stat-widget/spec.md#requirement-a-count-the-batch-withholds-is-not-asked-again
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
	const { answers, settle } = countAnswers()
	trackCounts(counts.map(({ register, schema, filter }) => countKey(register, schema, filter)), answers, settledFigure)
	try {
		const response = await fetch(prefixUrl('/apps/openregister/api/objects/counts'), {
			method: 'POST',
			headers: buildHeaders(),
			body: JSON.stringify({ counts }),
		})
		if (response.ok) {
			const data = await response.json()
			if (data && Array.isArray(data.results) && data.results.length === counts.length) {
				figures = data.results.map(figureOf)
				settle(data.results.map((result) => result?.count))
			}
		}
	} catch {
		figures = null
	}
	settle([])
	batch.forEach(({ resolve, reject }, index) => {
		const figure = figures === null ? undefined : figures[slots[index]]
		if (figure === WITHHELD) {
			// OpenRegister withholds a pair its list read would refuse too
			// (unknown, or not readable by this user): asking again only adds a
			// request that fails the same way, a wave after the batch.
			reject(new Error('count withheld'))
			return
		}
		resolve(figure)
	})
}

/**
 * Count the records of a register/schema that a resolved filter matches,
 * sharing one request with the other counts asked in the same task.
 *
 * @param {string|number} register The register (slug or id).
 * @param {string|number} schema The schema (slug or id).
 * @param {object} filter The resolved filter map (see `isBatchableFilter`).
 * @return {Promise<number|undefined>} The count, or undefined when the caller must read it itself; rejects when the endpoint withholds it.
 * @spec openspec/specs/stat-widget/spec.md#requirement-a-count-the-batch-withholds-is-not-asked-again
 */
export function batchedListCount(register, schema, filter) {
	if (!register || !schema || !isBatchableFilter(filter)) {
		return Promise.resolve(undefined)
	}
	const entry = { register, schema, filter: countFilterParams(filter) }
	// The same count already out in a batch: its answer, not another request.
	const onItsWay = countInFlight(countKey(register, schema, entry.filter))
	if (onItsWay !== undefined) {
		return onItsWay
	}
	return new Promise((resolve, reject) => {
		if (pending === null) {
			pending = []
			setTimeout(() => {
				const batch = pending
				pending = null
				flush(batch)
			}, 0)
		}
		pending.push({ entry, resolve, reject })
	})
}

/**
 * The total of a list, read through the shared count batch when it can be.
 *
 * Resolves the filter's tokens with `ctx` and asks {@link batchedListCount}
 * first, so the counts asked in the same task (by every widget instance on
 * the page) go out as one `POST /api/objects/counts`, identical ones once.
 * A count the batch cannot answer is read as before, with its own one-record
 * list request ({@link fetchListTotal}), whose errors it keeps; a count the
 * batch withholds rejects without that request.
 *
 * @param {string} register The register slug.
 * @param {string} schema The schema slug.
 * @param {object} filter The filter map (may carry tokens).
 * @param {object} [ctx] Token-resolution context for the filter.
 * @return {Promise<number|null>} The total, or null when the list answer carries none.
 * @spec openspec/changes/archive/2026-12-05-list-counts-in-one-request/specs/index-page/spec.md#requirement-list-counts-go-out-as-one-request
 */
export async function sharedListTotal(register, schema, filter, ctx) {
	const resolved = resolveFilterTokens(filter || {}, ctx || {})
	const count = await batchedListCount(register, schema, resolved)
	if (count !== undefined) {
		return count
	}
	return fetchListTotal(register, schema, filter || {}, ctx)
}

/**
 * The totals of several lists, joining the shared count batch when they can.
 *
 * When every list names its register and schema and its resolved filter can
 * be batched, each total goes through {@link sharedListTotal}: the lists join
 * the counts other widgets ask in the same task, so one page open sends one
 * `POST /api/objects/counts` instead of one per asker. Otherwise the lists are
 * counted together as before ({@link fetchListTotals}).
 *
 * @param {Array<{register: string, schema: string, filter: object}>} lists The lists to count.
 * @param {object} [ctx] Token-resolution context for the filters.
 * @return {Promise<Array<number|null>>} The total per list, in order; null when a count failed.
 * @spec openspec/changes/archive/2026-12-05-list-counts-in-one-request/specs/index-page/spec.md#requirement-list-counts-go-out-as-one-request
 */
export function sharedListTotals(lists, ctx) {
	if (!Array.isArray(lists) || lists.length === 0) {
		return Promise.resolve([])
	}
	const batchable = lists.every(({ register, schema, filter }) => register && schema
		&& isBatchableFilter(resolveFilterTokens(filter || {}, ctx || {})))
	if (!batchable) {
		return fetchListTotals(lists, ctx)
	}
	return Promise.all(lists.map(({ register, schema, filter }) => sharedListTotal(register, schema, filter, ctx).catch(() => null)))
}
