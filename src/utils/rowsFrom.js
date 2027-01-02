/**
 * SPDX-FileCopyrightText: 2027 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Rows for a `lines` field read from a source: `rowsFrom` fills the rows of a
 * form page from an endpoint or an OpenRegister schema when another answer
 * changes, and keeps the user's edits when the driving answer changes again.
 *
 * @spec openspec/changes/form-lines-rows-from/specs/form-page/spec.md
 */

import { fetchEndpointSource } from '../composables/useEndpointSource.js'
import { emptyRows } from './formLines.js'
import { isOptionsFrom, optionsFromAppMissing, optionsFromSource, resolveFormTokens } from './optionsFrom.js'
import { readPath } from './readPath.js'

/** The key a loaded row carries so it is recognised again; removed before submit. */
export const ROW_SOURCE_KEY = '__rowSource'

const isPlainObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)

/**
 * Whether a `rowsFrom` declaration names a source and which sub-fields to fill.
 *
 * @param {*} from The declaration.
 * @return {boolean} True for a source (`url` or `register` + `schema`) with a non-empty `map`.
 */
export function isRowsFrom(from) {
	return isOptionsFrom(from) && isPlainObject(from.map) && Object.keys(from.map).length > 0
}

/**
 * Split a resolved source into one source per value of its first list-valued
 * parameter, so two picked orders read as two requests.
 *
 * @param {object} source The `{ url, params }` from `optionsFromSource`.
 * @return {object[]} The sources to read.
 */
function fanOut(source) {
	const params = isPlainObject(source.params) ? source.params : {}
	const listKey = Object.keys(params).find((key) => Array.isArray(params[key]))
	if (listKey === undefined) {
		return [source]
	}
	return params[listKey].map((value) => ({ ...source, params: { ...params, [listKey]: value } }))
}

/**
 * Read the rows of a `rowsFrom` source for the form's current answers.
 *
 * @param {object} from The field's `rowsFrom`.
 * @param {object} formData The form's answers, for `@answer.<key>` tokens.
 * @return {Promise<{id: string, values: object}[]>} One entry per source record, its id and the mapped sub-field values. A failed read gives `[]`.
 */
export async function loadRowsFrom(from, formData) {
	const resolved = resolveFormTokens(from, formData)
	const source = optionsFromSource(resolved)
	if (!source || optionsFromAppMissing(resolved)) {
		return []
	}
	const out = []
	const seen = new Set()
	for (const one of fanOut(source)) {
		let data
		try {
			data = await fetchEndpointSource(one, {}, { force: true })
		} catch {
			continue
		}
		for (const row of Array.isArray(data) ? data : []) {
			const id = row && typeof row === 'object' ? (row.id ?? row['@self']?.id ?? row.uuid) : null
			if (id === null || id === undefined || id === '' || seen.has(String(id))) {
				continue
			}
			seen.add(String(id))
			out.push({
				id: String(id),
				values: Object.fromEntries(Object.entries(resolved.map).map(([sub, path]) => [sub, readPath(row, path)])),
			})
		}
	}
	return out
}

/**
 * Bring the current rows in step with the loaded ones: a row of a record still
 * loaded keeps what the user typed, a row of a record no longer loaded goes,
 * a new record adds a row, and rows the user added by hand stay.
 *
 * @param {object[]} current The field's rows now.
 * @param {{id: string, values: object}[]} loaded The rows the source gave.
 * @param {number} minRows The field's `minItems`.
 * @return {object[]} The rows to show.
 */
export function mergeRowsFrom(current, loaded, minRows = 1) {
	const loadedIds = new Set(loaded.map((entry) => entry.id))
	const isBlank = (row) => !row || (typeof row === 'object' && Object.keys(row).length === 0)
	const kept = (Array.isArray(current) ? current : []).filter((row) => {
		if (row && row[ROW_SOURCE_KEY] !== undefined) {
			return loadedIds.has(String(row[ROW_SOURCE_KEY]))
		}
		return !(isBlank(row) && loaded.length > 0)
	})
	const held = new Set(kept.filter((row) => row && row[ROW_SOURCE_KEY] !== undefined).map((row) => String(row[ROW_SOURCE_KEY])))
	const added = loaded
		.filter((entry) => !held.has(entry.id))
		.map((entry) => ({ ...entry.values, [ROW_SOURCE_KEY]: entry.id }))
	const rows = [...kept, ...added]
	return rows.length > 0 ? rows : emptyRows(minRows)
}

/**
 * A row without the bookkeeping key, as submit sends it.
 *
 * @param {object} row One row.
 * @return {object} The row.
 */
export function withoutRowSource(row) {
	if (!isPlainObject(row) || !(ROW_SOURCE_KEY in row)) {
		return row
	}
	const { [ROW_SOURCE_KEY]: omitted, ...rest } = row
	return rest
}
