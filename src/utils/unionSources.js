/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * unionSources: the rows of an index page that lists several schemas
 * (`sources: [{ register?, schema, label? }]`) as one list, with the type
 * that names each row's source.
 *
 * @module utils/unionSources
 */

import { readPath } from './readPath.js'

/** The key a union row carries its source type under. */
export const UNION_TYPE_KEY = '_sourceType'

/**
 * The type value of a source: its label, else its schema.
 *
 * @param {{schema: string, label?: string}} source The source.
 * @return {string} The type value.
 */
export function sourceType(source) {
	return (source && (source.label || source.schema)) || ''
}

/**
 * Compare two sort values: absent values last, numbers by size, the rest as text.
 *
 * @param {unknown} a The first value.
 * @param {unknown} b The second value.
 * @return {number} Negative, zero or positive, ascending.
 */
function compareValues(a, b) {
	const aMissing = a === undefined || a === null || a === ''
	const bMissing = b === undefined || b === null || b === ''
	if (aMissing || bMissing) {
		return aMissing === bMissing ? 0 : (aMissing ? 1 : -1)
	}
	if (typeof a === 'number' && typeof b === 'number') {
		return a - b
	}
	return String(a).localeCompare(String(b))
}

/**
 * The rows of every source as one list: each row a shallow copy carrying its
 * source type under `UNION_TYPE_KEY`, sorted together on `sortKey` when given
 * (absent values last in either order), else in source order.
 *
 * @spec openspec/changes/multi-source-index-timeline/specs/index-sources/spec.md#requirement-an-index-page-can-list-the-union-of-several-schemas
 * @param {Array<{schema: string, label?: string}>} sources The sources, in declared order.
 * @param {Array<Array<object>>} rowsBySource The rows each source answered, by source index.
 * @param {{sortKey?: string, order?: ('asc'|'desc')}} [sort] The sort.
 * @return {Array<object>} The union rows.
 */
export function unionRows(sources, rowsBySource, sort = {}) {
	const list = (Array.isArray(sources) ? sources : []).flatMap((source, i) => {
		const rows = Array.isArray(rowsBySource && rowsBySource[i]) ? rowsBySource[i] : []
		return rows.map((row) => ({ ...row, [UNION_TYPE_KEY]: sourceType(source) }))
	})
	if (!sort.sortKey) {
		return list
	}
	const sign = sort.order === 'desc' ? -1 : 1
	return list
		.map((row, index) => ({ row, index, value: readPath(row, sort.sortKey) }))
		.sort((x, y) => {
			const xMissing = x.value === undefined || x.value === null || x.value === ''
			const yMissing = y.value === undefined || y.value === null || y.value === ''
			const cmp = xMissing || yMissing ? compareValues(x.value, y.value) : sign * compareValues(x.value, y.value)
			return cmp || x.index - y.index
		})
		.map((entry) => entry.row)
}

/**
 * The type filter's options: one per distinct source type, in declared order.
 *
 * @param {Array<{schema: string, label?: string}>} sources The sources.
 * @param {(text: string) => string} [translate] Translates a label.
 * @return {Array<{value: string, label: string}>} The options.
 */
export function unionTypeOptions(sources, translate = (text) => text) {
	const seen = new Set()
	return (Array.isArray(sources) ? sources : []).reduce((options, source) => {
		const value = sourceType(source)
		if (value && !seen.has(value)) {
			seen.add(value)
			options.push({ value, label: translate(value) })
		}
		return options
	}, [])
}

/**
 * The union rows of one type; every row when no type is chosen.
 *
 * @param {Array<object>} rows The union rows.
 * @param {string} [type] The chosen type.
 * @return {Array<object>} The rows of that type.
 */
export function filterUnionType(rows, type) {
	const list = Array.isArray(rows) ? rows : []
	return type ? list.filter((row) => row && row[UNION_TYPE_KEY] === type) : list
}
