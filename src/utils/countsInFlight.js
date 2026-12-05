/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * countsInFlight: a count already on its way is not asked again.
 *
 * The page's count batches (`POST /api/objects/counts`, sent by
 * fetchListTotals and batchedListCount) record each count they carry here
 * while the request is out. A count asked for the same list with the same
 * filter in that time takes the answer of the request already out instead of
 * sending one of its own (a menu badge counting what the index page's tabs
 * count too). Nothing is kept once the request settles, so an answer is
 * never reused after it arrived.
 *
 * @module utils/countsInFlight
 * @spec openspec/changes/archive/2026-12-05-list-counts-in-one-request/specs/index-page/spec.md#requirement-list-counts-go-out-as-one-request
 */

const inFlight = new Map()

/**
 * A value with its object keys sorted, at every depth.
 *
 * @param {object|Array|string|number|boolean|null} value The value.
 * @return {object|Array|string|number|boolean|null} The same value with sorted keys.
 */
function sorted(value) {
	if (Array.isArray(value)) {
		return value.map(sorted)
	}
	if (value && typeof value === 'object') {
		return Object.keys(value).sort().reduce((out, key) => {
			out[key] = sorted(value[key])
			return out
		}, {})
	}
	return value
}

/**
 * The key of one count: its register, schema and filter parameters
 * (countFilterParams), whatever order the filter was written in.
 *
 * @param {string|number} register The register.
 * @param {string|number} schema The schema.
 * @param {object} params The filter as request parameters.
 * @return {string} The key.
 */
export function countKey(register, schema, params) {
	return JSON.stringify([String(register), String(schema), sorted(params || {})])
}

/**
 * The answer of a count that is on its way: a promise of the count, or of
 * undefined when its request did not give one (the caller reads it its own
 * way), or rejecting when the endpoint withheld it. Undefined when no such
 * count is out.
 *
 * @param {string} key The count's key (countKey).
 * @return {Promise<number|undefined>|undefined} The answer on its way, if any.
 */
export function countInFlight(key) {
	return inFlight.get(key)
}

/**
 * Resolves once the current task is done: a low-priority count (a menu
 * badge) waits for it, so the counts the page starts in the same turn (the
 * index page's tabs, woken by the same team read) are on their way first and
 * it can take their answer.
 *
 * @return {Promise<void>}
 */
export function afterCurrentTask() {
	return new Promise((resolve) => {
		setTimeout(resolve, 0)
	})
}

/**
 * What a waiting caller gets from one answer of the batch endpoint: the
 * count; a rejection for `count: null` (the endpoint withholds a list the
 * reader cannot read, so asking again fails the same way); undefined for no
 * answer, so the caller reads the count its own way.
 *
 * @param {number|null|undefined} count The answer's `count`.
 * @return {number|undefined} The figure.
 * @throws {Error} When the endpoint withheld the count.
 */
export function settledFigure(count) {
	if (typeof count === 'number') {
		return count
	}
	if (count === null) {
		throw new Error('count withheld')
	}
	return undefined
}

/**
 * The answers of a counts request that is about to go out, and the handle
 * that settles them: call `settle` with the `count` per entry once the
 * request answered, or with an empty list when it gave none.
 *
 * @return {{answers: Promise<Array<number|null|undefined>>, settle: function(Array): void}} The answers and their handle.
 */
export function countAnswers() {
	let settle = () => {}
	const answers = new Promise((resolve) => {
		settle = resolve
	})
	return { answers, settle }
}

/**
 * Record the counts a request carries until it settles.
 *
 * @param {string[]} keys The keys of the counts, in the request's order.
 * @param {Promise<Array<number|undefined>>} answers The answer per key, in the same order; undefined when the request gave none.
 * @param {function(number|null|undefined): (number|undefined)} [figureOf] Maps one answer to what a waiting caller gets (default: the answer itself).
 * @return {void}
 */
export function trackCounts(keys, answers, figureOf = (answer) => answer) {
	const own = new Map()
	keys.forEach((key, index) => {
		if (inFlight.has(key) || own.has(key)) {
			return
		}
		const promise = answers.then((list) => figureOf(Array.isArray(list) ? list[index] : undefined), () => undefined)
		// A waiting caller sees a rejection; nobody waiting must not raise an unhandled one.
		promise.catch(() => {})
		own.set(key, promise)
		inFlight.set(key, promise)
	})
	const clear = () => own.forEach((promise, key) => {
		if (inFlight.get(key) === promise) {
			inFlight.delete(key)
		}
	})
	answers.then(clear, clear)
}
