/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * batchedRefReads: reference cells that miss the cache together share ONE read.
 *
 * A `fkResolve` column read each referenced object with its own GET, so 20 rows
 * pointing at 20 courses cost 20 requests in one burst after the list read.
 * Every id asked through here in the same tick is collected per store and
 * object type. Two or more distinct ids go out as ONE `_ids` list read
 * (`store.fetchCollectionForOptions`); its whole rows are written to the
 * store's object cache, as `fetchObject` would. A single id keeps the store's
 * own `fetchObject` (and its in-flight dedup). A whole row an options read
 * already fetched (`store.knownRow`, after the running ones settle) answers
 * without a request. An id the list read does not
 * return, and every id of a list read that fails, is read with its own
 * `fetchObject`, so a caller never gets less than its own read would give.
 *
 * @module utils/batchedRefReads
 * @spec openspec/changes/fk-resolve-batched-per-tick/specs/fk-resolve-batched-per-tick/spec.md#requirement-reference-cells-that-miss-the-cache-in-the-same-tick-share-one-read-per-schema
 */

/** Groups collected in the current tick, by store and type. */
let pending = null

/**
 * The id a row answers to: `id`, else `uuid`, else `@self.id`.
 *
 * @param {object} row A row of a list read.
 * @return {string[]} Every id the row can be asked by.
 */
function rowIds(row) {
	if (!row || typeof row !== 'object') {
		return []
	}
	const self = row['@self'] && typeof row['@self'] === 'object' ? row['@self'] : {}
	return [row.id, row.uuid, self.id, self.uuid]
		.filter((id) => id !== undefined && id !== null && id !== '')
		.map(String)
}

/**
 * Read one object with the store's own `fetchObject`; null on any failure.
 *
 * @param {object} store The object store.
 * @param {string} type The store's object type.
 * @param {string} id The object id.
 * @return {Promise<object|null>} The object, or null.
 */
async function readOne(store, type, id) {
	try {
		const obj = await store.fetchObject(type, id)
		return obj === undefined ? null : obj
	} catch {
		return null
	}
}

/**
 * Write rows into the store's object cache for one type in one assignment.
 *
 * @param {object} store The object store.
 * @param {string} type The store's object type.
 * @param {Map<string, object>} rows Row by id.
 */
function cacheRows(store, type, rows) {
	if (rows.size === 0) {
		return
	}
	try {
		const objects = store.objects || {}
		store.objects = {
			...objects,
			[type]: { ...(objects[type] || {}), ...Object.fromEntries(rows) },
		}
	} catch {
		// A store without a writable cache still answers the callers.
	}
}

/**
 * Send one group: one `_ids` read for two or more ids, else `fetchObject`.
 *
 * @param {{store: object, type: string, waiters: Map<string, Array<function(object|null): void>>}} group The group.
 * @return {Promise<void>}
 */
async function sendGroup({ store, type, waiters }) {
	const answer = (id, obj) => (waiters.get(id) || []).forEach((resolve) => resolve(obj))
	const held = (store.objects && store.objects[type]) || {}
	const known = new Map()
	// A whole row an options read already fetched answers without a request.
	const takeKnown = (ids) => ids.filter((id) => {
		const row = typeof store.knownRow === 'function' ? store.knownRow(id) : null
		if (row) {
			known.set(id, row)
			return false
		}
		return true
	})
	let wanted = []
	for (const id of waiters.keys()) {
		if (held[id]) {
			answer(id, held[id])
		} else {
			wanted.push(id)
		}
	}
	wanted = takeKnown(wanted)
	if (wanted.length > 0 && typeof store.knownRowsSettled === 'function' && await store.knownRowsSettled().catch(() => false)) {
		wanted = takeKnown(wanted)
	}
	cacheRows(store, type, known)
	known.forEach((row, id) => answer(id, row))
	if (wanted.length < 2 || typeof store.fetchCollectionForOptions !== 'function') {
		await Promise.all(wanted.map(async (id) => answer(id, await readOne(store, type, id))))
		return
	}
	let list
	try {
		const result = await store.fetchCollectionForOptions(type, { _ids: wanted.join(','), _limit: wanted.length })
		list = Array.isArray(result) ? result : []
	} catch {
		list = []
	}
	const rows = new Map()
	for (const row of list) {
		for (const id of rowIds(row)) {
			if (wanted.includes(id) && !rows.has(id)) {
				rows.set(id, row)
			}
		}
	}
	cacheRows(store, type, rows)
	await Promise.all(wanted.map(async (id) => answer(id, rows.has(id) ? rows.get(id) : await readOne(store, type, id))))
}

/**
 * Send every group collected in this tick.
 */
function flush() {
	const groups = pending
	pending = null
	for (const group of groups.values()) {
		sendGroup(group).catch(() => {
			group.waiters.forEach((resolvers) => resolvers.forEach((resolve) => resolve(null)))
		})
	}
}

/**
 * Read a referenced object, sharing one `_ids` read with every other id of
 * the same store and type asked in the same tick. Never rejects: a failed or
 * empty read resolves to null, so the caller can show the raw id.
 *
 * @param {object} store The object store (needs `fetchObject`; `fetchCollectionForOptions` enables batching).
 * @param {string} type The store's object type for the referenced schema.
 * @param {string} id The object id.
 * @return {Promise<object|null>} The object, or null.
 */
export function readRefBatched(store, type, id) {
	if (!store || !type || id === undefined || id === null || id === '') {
		return Promise.resolve(null)
	}
	const key = String(id)
	return new Promise((resolve) => {
		if (pending === null) {
			pending = new Map()
			Promise.resolve().then(flush)
		}
		let byType = null
		for (const group of pending.values()) {
			if (group.store === store && group.type === type) {
				byType = group
				break
			}
		}
		if (byType === null) {
			byType = { store, type, waiters: new Map() }
			pending.set(Symbol('group'), byType)
		}
		if (!byType.waiters.has(key)) {
			byType.waiters.set(key, [])
		}
		byType.waiters.get(key).push(resolve)
	})
}
