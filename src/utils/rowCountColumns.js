/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A list column that counts related objects per row (`countFrom`): which
 * columns count, and each row's filter with its `@row.<field>` tokens filled.
 *
 * @module utils/rowCountColumns
 * @spec openspec/changes/screens-relation-pages/specs/relation-pages/spec.md#requirement-a-list-column-can-count-related-objects-per-row
 */

/**
 * The columns that declare a usable `countFrom` (`{ register, schema, filter? }`).
 *
 * @param {Array<object>} columns The rendered columns.
 * @return {Array<object>} The counting columns.
 */
export function countColumnsOf(columns) {
	return (Array.isArray(columns) ? columns : []).filter((col) => col && typeof col.key === 'string'
		&& col.countFrom && typeof col.countFrom === 'object'
		&& typeof col.countFrom.register === 'string' && col.countFrom.register !== ''
		&& typeof col.countFrom.schema === 'string' && col.countFrom.schema !== '')
}

/**
 * A field of a row, by dotted path (`@self.id`).
 *
 * @param {object} row The row.
 * @param {string} path The dotted path.
 * @return {unknown} The value, or undefined.
 */
function fieldOf(row, path) {
	return path.split('.').reduce((value, part) => (value && typeof value === 'object' ? value[part] : undefined), row)
}

/**
 * The filter with every `@row.<field>` string replaced by that field of the
 * row; other values (and other tokens) unchanged. Null when a row token has
 * no value, so the caller does not count a list the row cannot narrow.
 *
 * @param {object} filter The column's `countFrom.filter`.
 * @param {object} row The row.
 * @return {object|null} The filled filter, or null.
 */
export function fillRowTokens(filter, row) {
	let missing = false
	const fill = (value) => {
		if (typeof value === 'string' && value.startsWith('@row.')) {
			const found = fieldOf(row, value.slice('@row.'.length))
			if (found === undefined || found === null || found === '') {
				missing = true
				return value
			}
			return found
		}
		if (Array.isArray(value)) {
			return value.map(fill)
		}
		if (value && typeof value === 'object') {
			return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, fill(inner)]))
		}
		return value
	}
	const filled = fill(filter && typeof filter === 'object' ? filter : {})
	return missing ? null : filled
}
