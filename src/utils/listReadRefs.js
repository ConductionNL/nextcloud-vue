/**
 * SPDX-FileCopyrightText: 2027 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: EUPL-1.2
 *
 * listReadRefs: a table's list read carries the objects its reference cells point to.
 *
 * An `fkResolve` cell shows the label of the object its row's value points to.
 * Without help it reads that object after the rows arrive: a second round of
 * requests. OpenRegister's named extend, `_extend[_ref_<key>]=<key>`, renders
 * the referenced object under `_ref_<key>` and leaves the uuid in `<key>`, so
 * the row keeps the shape the cells expect. These helpers ask for that in the
 * list read and move the returned objects into the store's object cache, where
 * the cell looks first. A reference the list read did not answer (not found, or
 * not readable for this user) keeps the batched read the cell uses today.
 *
 * @spec openspec/changes/object-table-refs-in-list-read/specs/object-table-refs-in-list-read/spec.md
 */

import { resolveObjectOpType } from './actionsDispatcher.js'

/** The prefix of the key a named extend stores a referenced object under. */
export const REF_PREFIX = '_ref_'

/**
 * The reference columns of a table: `fkResolve` cells with a key, register and schema.
 *
 * @param {Array<object>} columns The table's columns.
 * @return {Array<{key: string, register: string, schema: string}>} One entry per reference column.
 */
export function refColumnsOf(columns) {
	if (!Array.isArray(columns)) {
		return []
	}
	const seen = new Set()
	const refs = []
	for (const col of columns) {
		const props = (col && col.widgetProps) || {}
		const key = col && typeof col.key === 'string' ? col.key : ''
		if (!col || col.widget !== 'fkResolve' || key === '' || key.includes('.') || !props.register || !props.schema || seen.has(key)) {
			continue
		}
		seen.add(key)
		refs.push({ key, register: String(props.register), schema: String(props.schema) })
	}
	return refs
}

/**
 * The query parameters that make the list read carry the referenced objects.
 *
 * @param {Array<object>} columns The table's columns.
 * @return {Object<string, string>} `{ '_extend[_ref_<key>]': '<key>' }` per reference column.
 */
export function refExtendParams(columns) {
	const params = {}
	for (const { key } of refColumnsOf(columns)) {
		params[`_extend[${REF_PREFIX}${key}]`] = key
	}
	return params
}

/**
 * The ids a referenced object answers to: `id`, `uuid` and their `@self` twins.
 *
 * @param {object} obj A referenced object.
 * @return {string[]} Its ids.
 */
function idsOf(obj) {
	const self = obj['@self'] && typeof obj['@self'] === 'object' ? obj['@self'] : {}
	return [obj.id, obj.uuid, self.id, self.uuid]
		.filter((id) => id !== undefined && id !== null && id !== '')
		.map(String)
}

/**
 * Move the referenced objects a list read carried into the store's object cache.
 *
 * Every `_ref_<key>` entry is removed from its row, whether or not it held an
 * object, so the rows look as they would without the extend.
 *
 * @param {Array<object>} rows The rows of the list read; changed in place.
 * @param {Array<object>} columns The table's columns.
 * @param {object|null} store The object store, or null.
 * @return {number} How many distinct referenced objects went into the cache.
 */
export function takeRefObjects(rows, columns, store) {
	const refs = refColumnsOf(columns)
	if (!Array.isArray(rows) || refs.length === 0) {
		return 0
	}
	const byType = new Map()
	for (const { key, register, schema } of refs) {
		const alias = REF_PREFIX + key
		const type = store ? resolveObjectOpType(store, { register, schema }, { exactSchema: true }) : ''
		for (const row of rows) {
			if (!row || typeof row !== 'object' || !(alias in row)) {
				continue
			}
			const carried = row[alias]
			delete row[alias]
			if (!type) {
				continue
			}
			for (const obj of (Array.isArray(carried) ? carried : [carried])) {
				if (!obj || typeof obj !== 'object') {
					continue
				}
				const held = byType.get(type) || new Map()
				idsOf(obj).forEach((id) => held.set(id, obj))
				byType.set(type, held)
			}
		}
	}
	let count = 0
	try {
		const objects = store && store.objects ? store.objects : {}
		let next = objects
		byType.forEach((held, type) => {
			next = { ...next, [type]: { ...(next[type] || {}), ...Object.fromEntries(held) } }
			count += new Set(held.values()).size
		})
		if (store && byType.size > 0) {
			store.objects = next
		}
	} catch {
		// A store without a writable cache: the cells read as before.
		return 0
	}
	return count
}

/**
 * A list read's parameters with the reference columns' named extends added.
 *
 * A comma-separated `_extend` string becomes a list first: PHP lets a later
 * `_extend[...]` entry replace an earlier plain `_extend=a,b`, which would drop it.
 *
 * @param {object|null|undefined} params The read's own parameters.
 * @param {Array<object>} columns The table's columns.
 * @return {object|null|undefined} The parameters to send; the same object when no column is a reference.
 */
export function withRefExtends(params, columns) {
	const refs = refExtendParams(columns)
	if (Object.keys(refs).length === 0) {
		return params
	}
	const own = { ...(params || {}) }
	if (typeof own._extend === 'string') {
		own._extend = own._extend.split(',').map((e) => e.trim()).filter((e) => e !== '')
	}
	return { ...own, ...refs }
}
