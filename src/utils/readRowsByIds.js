/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * readRowsByIds: read several objects of one register/schema in one list
 * request (`_ids`), for callers that resolve a set of reference ids at once
 * (a chart's group keys). A chart grouped by status read each status object
 * on its own: seven requests where one does. A reference keyed on another
 * field (`keyField`, e.g. a category's `key`) is read the same way, filtered
 * on that field.
 *
 * @module utils/readRowsByIds
 */

import axios from '@nextcloud/axios'
import { generateUrl } from '@nextcloud/router'

/** Most ids one request names. */
const CHUNK = 100

/**
 * The id a row answers to.
 *
 * @param {object} row An object row.
 * @return {string|null} The id, or null.
 */
function idOf(row) {
	if (!row || typeof row !== 'object') {
		return null
	}
	const id = row.id ?? row.uuid ?? (row['@self'] && row['@self'].id)
	return id === undefined || id === null || id === '' ? null : String(id)
}

/**
 * Read the objects with these ids, one request per hundred ids. Fails soft:
 * an id the answer lacks (or a failed request) is simply not in the map, so
 * the caller falls back to its own read of that one object. With a
 * `keyField` other than `id` the values are matched on that field
 * (`<keyField>[]=a&<keyField>[]=b`, one request for any number of values),
 * and the map's `answered` property says whether every request was
 * answered, so a caller knows a missing value names no object.
 *
 * @param {string} register The register (slug or id).
 * @param {string} schema The schema (slug or id).
 * @param {Array<string|number>} ids The ids (or key values); empty ones are dropped. Fewer than two read nothing.
 * @param {string} [keyField] The field the values are matched on (default the id).
 * @return {Promise<Map<string, object>>} The rows by id (or key value).
 * @spec openspec/specs/chart-widget/spec.md#requirement-a-charts-reference-group-labels-come-from-one-read
 */
export async function readRowsByIds(register, schema, ids, keyField) {
	if (typeof keyField === 'string' && keyField !== '' && keyField !== 'id') {
		return readRowsByKey(register, schema, ids, keyField)
	}
	const rows = new Map()
	const distinct = [...new Set((ids || []).filter((id) => id !== null && id !== undefined && id !== '').map(String))]
	if (!register || !schema || distinct.length < 2) {
		return rows
	}
	const url = generateUrl('/apps/openregister/api/objects/{register}/{schema}', { register, schema })
	const chunks = []
	for (let i = 0; i < distinct.length; i += CHUNK) {
		chunks.push(distinct.slice(i, i + CHUNK))
	}
	await Promise.all(chunks.map(async (chunk) => {
		try {
			const res = await axios.get(url, { params: { _ids: chunk.join(','), _limit: chunk.length } })
			const data = res && res.data
			const list = Array.isArray(data) ? data : (data && Array.isArray(data.results) ? data.results : [])
			const wanted = new Set(chunk)
			for (const row of list) {
				const id = idOf(row)
				if (id !== null && wanted.has(id)) {
					rows.set(id, row)
				}
			}
		} catch {
			// The caller reads these one by one.
		}
	}))
	return rows
}

/**
 * Read the objects whose `keyField` holds one of these values, in one list
 * request filtered on that field.
 *
 * @param {string} register The register (slug or id).
 * @param {string} schema The schema (slug or id).
 * @param {Array<string|number>} values The key values; empty ones are dropped. Fewer than two read nothing.
 * @param {string} keyField The field the values are matched on.
 * @return {Promise<Map<string, object>>} The rows by key value, `answered` when the request was answered.
 * @spec openspec/specs/chart-widget/spec.md#requirement-a-charts-reference-group-labels-come-from-one-read
 */
async function readRowsByKey(register, schema, values, keyField) {
	const rows = new Map()
	rows.answered = false
	const distinct = [...new Set((values || []).filter((value) => value !== null && value !== undefined && value !== '').map(String))]
	if (!register || !schema || distinct.length < 2) {
		return rows
	}
	const url = generateUrl('/apps/openregister/api/objects/{register}/{schema}', { register, schema })
	try {
		const res = await axios.get(url, { params: { [keyField]: distinct, _limit: Math.max(distinct.length, 20) } })
		const data = res && res.data
		const list = Array.isArray(data) ? data : (data && Array.isArray(data.results) ? data.results : [])
		const wanted = new Set(distinct)
		for (const row of list) {
			const value = row && typeof row === 'object' ? row[keyField] : undefined
			if (value !== undefined && value !== null && wanted.has(String(value)) && !rows.has(String(value))) {
				rows.set(String(value), row)
			}
		}
		rows.answered = true
	} catch {
		// The caller reads these one by one.
	}
	return rows
}

/** How many rows a key vocabulary read asks for. */
export const KEY_VOCABULARY_LIMIT = 100

/**
 * Read the first rows of a collection whose rows are named by a key field (a
 * vocabulary of codes such as ticket categories), by that key, before anyone
 * knows which keys are wanted. A chart grouped on such a key starts this read
 * beside its aggregation instead of after it, and uses it when it names every
 * group (see {@link vocabularyCovers}).
 *
 * @param {string} register The register (slug or id).
 * @param {string} schema The schema (slug or id).
 * @param {string} keyField The field the rows are keyed on.
 * @param {number} [limit] How many rows to ask for.
 * @return {Promise<Map<string, object>>} The rows by key value; `answered` when the request was answered, `complete` when it holds the whole collection.
 * @spec openspec/specs/chart-widget/spec.md#requirement-a-charts-keyed-reference-labels-are-read-beside-its-aggregation
 */
export async function readKeyVocabulary(register, schema, keyField, limit = KEY_VOCABULARY_LIMIT) {
	const rows = new Map()
	rows.answered = false
	rows.complete = false
	if (!register || !schema || typeof keyField !== 'string' || keyField === '' || keyField === 'id') {
		return rows
	}
	const url = generateUrl('/apps/openregister/api/objects/{register}/{schema}', { register, schema })
	try {
		const res = await axios.get(url, { params: { _limit: limit } })
		const data = res && res.data
		const list = Array.isArray(data) ? data : (data && Array.isArray(data.results) ? data.results : [])
		for (const row of list) {
			const value = row && typeof row === 'object' ? row[keyField] : undefined
			if (value !== undefined && value !== null && value !== '' && !rows.has(String(value))) {
				rows.set(String(value), row)
			}
		}
		rows.answered = true
		const total = data && !Array.isArray(data) ? Number(data.total) : NaN
		rows.complete = Array.isArray(data) ? list.length < limit : (Number.isFinite(total) && total <= list.length)
	} catch {
		// The caller reads the keys it needs on its own.
	}
	return rows
}

/**
 * Whether a vocabulary read names these keys: it holds every one of them, or
 * it holds the whole collection (a key it lacks then names no row).
 *
 * @param {Map<string, object>|null} vocabulary From {@link readKeyVocabulary}.
 * @param {Array<string|number|null>} keys The wanted keys; empty ones are ignored.
 * @return {boolean} True when the vocabulary can stand in for a read of these keys.
 * @spec openspec/specs/chart-widget/spec.md#requirement-a-charts-keyed-reference-labels-are-read-beside-its-aggregation
 */
export function vocabularyCovers(vocabulary, keys) {
	if (!vocabulary || vocabulary.answered !== true) {
		return false
	}
	if (vocabulary.complete === true) {
		return true
	}
	return (keys || []).every((key) => key === null || key === undefined || key === '' || vocabulary.has(String(key)))
}
