/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * detailWarmRead: the record read a page renderer starts for a detail page,
 * handed once to the detail page's own first read.
 *
 * CnPageRenderer reads a detail page's record as soon as the route resolves,
 * to warm the store; CnDetailPage then reads the same record again when it
 * mounts, after the first read has settled, so a case page asked
 * `objects/{register}/{schema}/{id}` twice per open. The renderer remembers
 * its read here and the detail page's first read takes it: same store, same
 * type, same id, same `_extend[]` values, and only within
 * {@link DETAIL_WARM_READ_MS} of the read starting. A taken read is gone, so
 * every later read (a refresh, a save) asks the server.
 *
 * @module utils/detailWarmRead
 * @spec openspec/changes/detail-page-record-read-once/specs/detail-page-record-read/spec.md#requirement-the-detail-page-takes-the-renderers-read-of-its-record
 */

/** How long a remembered read can be taken after it started, in ms. */
export const DETAIL_WARM_READ_MS = 10000

/**
 * The remembered reads per store: `type::id` to `{ extend, promise, at }`.
 *
 * @type {WeakMap<object, Map<string, {extend: string, promise: Promise<unknown>, at: number}>>}
 */
const WARM_READS = new WeakMap()

/**
 * The `_extend[]` values as one comparable string.
 *
 * @param {unknown} extend The values.
 * @return {string} Sorted, comma-joined.
 */
function extendKey(extend) {
	return (Array.isArray(extend) ? extend.filter((e) => typeof e === 'string' && e !== '') : []).sort().join(',')
}

/**
 * Remember a renderer's read of a record, for the detail page's first read.
 *
 * @param {object} store The object store the read writes.
 * @param {string} type The registered type slug.
 * @param {string|number} id The record id.
 * @param {string[]} extend The `_extend[]` values the read asked for.
 * @param {Promise<unknown>} promise The read.
 * @return {void}
 * @spec openspec/changes/detail-page-record-read-once/specs/detail-page-record-read/spec.md#requirement-the-detail-page-takes-the-renderers-read-of-its-record
 */
export function rememberDetailRead(store, type, id, extend, promise) {
	if (!store || typeof store !== 'object' || !type || id === undefined || id === null || id === '') {
		return
	}
	let reads = WARM_READS.get(store)
	if (!reads) {
		reads = new Map()
		WARM_READS.set(store, reads)
	}
	reads.set(`${type}::${id}`, { extend: extendKey(extend), promise, at: Date.now() })
}

/**
 * Take the remembered read of a record, once. Null when there is none, when
 * it asked for other `_extend[]` values, or when it is too old.
 *
 * @param {object} store The object store the caller reads through.
 * @param {string} type The registered type slug.
 * @param {string|number} id The record id.
 * @param {string[]} extend The `_extend[]` values the caller wants.
 * @return {Promise<unknown>|null} The read, or null to read afresh.
 * @spec openspec/changes/detail-page-record-read-once/specs/detail-page-record-read/spec.md#requirement-the-detail-page-takes-the-renderers-read-of-its-record
 */
export function takeDetailRead(store, type, id, extend) {
	const reads = store && typeof store === 'object' ? WARM_READS.get(store) : null
	if (!reads) {
		return null
	}
	const key = `${type}::${id}`
	const read = reads.get(key)
	if (!read) {
		return null
	}
	reads.delete(key)
	if (read.extend !== extendKey(extend) || Date.now() - read.at > DETAIL_WARM_READ_MS) {
		return null
	}
	return read.promise
}
