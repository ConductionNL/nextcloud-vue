/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * useRefLabels — resolve the ids of a reference column to a label field of
 * the referenced objects, one batched request per schema.
 *
 * @spec openspec/changes/archive/2026-12-05-index-ref-column-labels/tasks.md#task-1
 */
import { useObjectStore } from '../store/useObjectStore.js'
import { resolveObjectOpType } from '../utils/actionsDispatcher.js'

/**
 * Read a dotted path (`person.displayName`) from an object.
 *
 * @param {object} obj  The object.
 * @param {string} path Dotted path.
 * @return {*} The value, or undefined.
 */
function readPath(obj, path) {
	return String(path).split('.').reduce((cur, k) => (cur !== null && cur !== undefined && typeof cur === 'object' ? cur[k] : undefined), obj)
}

/**
 * Turn a field value into display text. A per-language map collapses to its first value.
 *
 * @param {*} raw The field value.
 * @return {string} Text, or '' when unusable.
 */
function asText(raw) {
	if (typeof raw === 'string') {
		return raw.trim()
	}
	if (typeof raw === 'number') {
		return String(raw)
	}
	if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
		const first = Object.values(raw).find((v) => typeof v === 'string' && v.trim() !== '')
		return first ? first.trim() : ''
	}
	return ''
}

/**
 * Pick the label off a referenced object: `labelField` first, then `title`,
 * `name` and `@self.name`.
 *
 * @param {object|null} obj        The referenced object.
 * @param {string}      labelField Preferred (possibly nested) property.
 * @return {string|null} The label, or null when none is usable.
 */
export function pickRefLabel(obj, labelField) {
	if (!obj || typeof obj !== 'object') {
		return null
	}
	for (const path of [labelField, 'title', 'name', '@self.name']) {
		if (!path) {
			continue
		}
		const text = asText(path.includes('.') ? readPath(obj, path) : obj[path])
		if (text !== '') {
			return text
		}
	}
	return null
}

/**
 * Read one field off a referenced object, with no fallback: a colour or an
 * icon name must not fall back to the title.
 *
 * @param {object|null} obj   The referenced object.
 * @param {string}      field The (possibly nested) property.
 * @return {string|null} The value as text, or null when it is empty.
 */
export function pickRefField(obj, field) {
	if (!obj || typeof obj !== 'object' || !field) {
		return null
	}
	const text = asText(readPath(obj, field))
	return text !== '' ? text : null
}

/**
 * Create a resolver bound to an object store. Labels are cached per register,
 * schema and label field for the lifetime of the resolver.
 *
 * @param {Function} getStore Returns the object store, or null when none is available.
 * @return {{resolve: Function, invalidate: Function}}
 */
export function createRefLabelResolver(getStore) {
	const cache = new Map()
	// One pending read per store and object type, flushed after the current
	// tick: calls made together (a pill's label, colour and icon) share it.
	const pending = new WeakMap()

	/**
	 * Queue ids and fields for one read of `type`, sent once the current tick ends.
	 *
	 * @param {object}   store  The object store.
	 * @param {string}   type   Object type slug.
	 * @param {string[]} ids    Ids to read.
	 * @param {string[]} fields Top-level fields the caller needs.
	 * @return {Promise<Map<string, object>>} Row by id; empty when the read fails.
	 * @spec openspec/changes/archive/2026-12-06-ref-labels-batched-per-tick/tasks.md#task-1
	 */
	const readBatched = (store, type, ids, fields) => {
		if (!pending.has(store)) {
			pending.set(store, new Map())
		}
		const byType = pending.get(store)
		let batch = byType.get(type)
		if (!batch) {
			batch = { ids: new Set(), fields: new Set() }
			batch.promise = Promise.resolve().then(async () => {
				byType.delete(type)
				const wanted = [...batch.ids]
				let rows
				try {
					rows = await store.fetchCollectionForOptions(type, {
						_ids: wanted.join(','),
						_limit: wanted.length,
						_fields: [...batch.fields].join(','),
					})
				} catch {
					rows = []
				}
				const byId = new Map()
				;(Array.isArray(rows) ? rows : []).forEach((row) => {
					const id = row && (row.id ?? row.uuid ?? (row['@self'] && row['@self'].id))
					if (id !== undefined && id !== null) {
						byId.set(String(id), row)
					}
				})
				return byId
			})
			byType.set(type, batch)
		}
		ids.forEach((id) => batch.ids.add(id))
		fields.forEach((f) => batch.fields.add(f))
		return batch.promise
	}

	const bucket = (key) => {
		if (!cache.has(key)) {
			cache.set(key, new Map())
		}
		return cache.get(key)
	}

	return {
		/**
		 * Resolve ids to labels. The ids not yet cached are read in one request
		 * per object type, shared by every call made in the same tick (the
		 * union of their ids and fields).
		 * An id that cannot be resolved maps to null; this never throws.
		 *
		 * @param {string}   register   Register slug of the referenced schema.
		 * @param {string}   schema     Schema slug of the referenced objects.
		 * @param {string[]} ids        Ids to resolve (duplicates are dropped).
		 * @param {string}   labelField Property holding the label (dotted paths allowed).
		 * @param {{strict?: boolean}} [options] `strict`: read exactly that field, with no
		 *   fallback to the title or name (a colour or an icon name).
		 * @return {Promise<Object<string, string|null>>} Label by id.
		 * @spec openspec/changes/archive/2026-12-06-ref-labels-batched-per-tick/tasks.md#task-1
		 */
		async resolve(register, schema, ids, labelField, options = {}) {
			const strict = options.strict === true
			const pick = strict ? pickRefField : pickRefLabel
			const distinct = [...new Set((ids || []).filter((id) => id !== null && id !== undefined && id !== '').map(String))]
			const out = {}
			if (distinct.length === 0) {
				return out
			}
			const store = typeof getStore === 'function' ? getStore() : null
			if (!store || !register || !schema) {
				distinct.forEach((id) => {
					out[id] = null
				})
				return out
			}
			let type
			try {
				type = resolveObjectOpType(store, { register, schema }, { exactSchema: true })
			} catch {
				distinct.forEach((id) => {
					out[id] = null
				})
				return out
			}
			const hit = bucket(`${type}::${labelField || ''}::${strict ? 'field' : 'label'}`)
			const lookUp = (candidates) => {
				const left = []
				for (const id of candidates) {
					if (hit.has(id)) {
						continue
					}
					const stored = store.objects && store.objects[type] && store.objects[type][id]
					let label = stored ? pick(stored, labelField) : null
					if (label === null && typeof store.knownRow === 'function') {
						// A whole row an options read already fetched (under any type key).
						const row = store.knownRow(id)
						label = pick(row, labelField)
						// Without the field that row is the answer (a case type with no colour):
						// a `_fields` read is the same collection read and answers it empty too.
						if (label === null && row) {
							hit.set(id, null)
							continue
						}
					}
					if (label !== null) {
						hit.set(id, label)
					} else {
						left.push(id)
					}
				}
				return left
			}
			let missing = lookUp(distinct)
			// An options read still running may bring these rows: wait for it, then look again.
			if (missing.length > 0 && typeof store.knownRowsSettled === 'function' && await store.knownRowsSettled().catch(() => false)) {
				missing = lookUp(missing)
			}
			if (missing.length > 0) {
				const top = labelField ? String(labelField).split('.')[0] : 'name'
				const byId = await readBatched(store, type, missing, strict ? [top] : [top, 'title', 'name'])
				missing.forEach((id) => hit.set(id, pick(byId.get(id), labelField)))
			}
			distinct.forEach((id) => {
				out[id] = hit.has(id) ? hit.get(id) : null
			})
			return out
		},

		/**
		 * Forget cached labels, all of them or those of one register and schema.
		 * Call after a write to a referenced object.
		 *
		 * @param {string} [register] Register slug.
		 * @param {string} [schema]   Schema slug.
		 */
		invalidate(register, schema) {
			if (!register) {
				cache.clear()
				return
			}
			for (const key of [...cache.keys()]) {
				if (key.includes(register) && (!schema || key.includes(schema))) {
					cache.delete(key)
				}
			}
		},
	}
}

/**
 * Composable form of the resolver, bound to the shared object store.
 *
 * @return {{resolve: Function, invalidate: Function}} The resolver.
 */
export function useRefLabels() {
	return createRefLabelResolver(() => {
		try {
			return useObjectStore()
		} catch {
			return null
		}
	})
}
