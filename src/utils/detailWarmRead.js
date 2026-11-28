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
 * `objects/{register}/{schema}/{id}` twice per open. The two may register the
 * record under different type slugs (the renderer `dossiq-case`, the page
 * `case`), so a read is matched on the register, schema and id the slug is
 * registered for. The renderer remembers its read here and the detail page's
 * first read takes it: same store, same record, same `_extend[]` values, and
 * only within {@link DETAIL_WARM_READ_MS} of the read starting. A taken read
 * is gone, so every later read (a refresh, a save) asks the server.
 *
 * @module utils/detailWarmRead
 * @spec openspec/changes/detail-page-record-read-once/specs/detail-page-record-read/spec.md#requirement-the-detail-page-takes-the-renderers-read-of-its-record
 */

/** How long a remembered read can be taken after it started, in ms. */
export const DETAIL_WARM_READ_MS = 10000

/**
 * The remembered reads per store: record key to `{ extend, promise, at }`.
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
 * The record a type slug and id name in a store: its registered register,
 * schema and id, or the slug and id when the slug is not registered.
 *
 * @param {object} store The object store.
 * @param {string} type The type slug.
 * @param {string|number} id The record id.
 * @return {string} The key.
 */
function recordKey(store, type, id) {
	const registered = store.objectTypeRegistry && store.objectTypeRegistry[type]
	return registered && registered.register && registered.schema
		? `${registered.register}/${registered.schema}/${id}`
		: `${type}::${id}`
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
	reads.set(recordKey(store, type, id), { extend: extendKey(extend), promise, at: Date.now() })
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
	const key = recordKey(store, type, id)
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

/**
 * The detail page's first read of its record: the renderer's read when there
 * is one to take, written into the page's own type slot as well, else a read
 * of its own. A taken read that brought nothing (refused, missing) is read
 * again here, so the page's own type records the error it shows.
 *
 * @param {object} store The object store.
 * @param {string} type The page's type slug.
 * @param {string|number} id The record id.
 * @param {string[]} extend The `_extend[]` values the page wants.
 * @return {Promise<unknown>} The record, or null.
 * @spec openspec/changes/detail-page-record-read-once/specs/detail-page-record-read/spec.md#requirement-the-detail-page-takes-the-renderers-read-of-its-record
 */
export async function readDetailRecord(store, type, id, extend) {
	const warm = takeDetailRead(store, type, id, extend)
	const data = warm ? await Promise.resolve(warm).catch(() => null) : null
	if (!data || typeof data !== 'object') {
		return store.fetchObject(type, id, { extend })
	}
	const current = store.objects && store.objects[type]
	if (!current || current[id] !== data) {
		store.objects = { ...store.objects, [type]: { ...(current || {}), [id]: data } }
	}
	return data
}
