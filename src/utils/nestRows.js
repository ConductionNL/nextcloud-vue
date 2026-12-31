/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * nestRows: a table's rows with each child row placed under its parent row,
 * so the parent can fold its children away.
 *
 * A row whose parent is not among the rows (filtered out, on another page, or
 * no parent at all) is a root. A child appears once, directly after its parent
 * and its earlier siblings' subtrees. A row that would be its own ancestor
 * (a cycle) is treated as a root. Pure: no store, no fetch, no Vue.
 *
 * @module utils/nestRows
 */

import { readPath } from './readPath.js'

/**
 * The key of a row's parent as text, or '' when it has none. A parent given
 * as an object (a resolved reference) is read at its `id`.
 *
 * @param {object} row The row.
 * @param {string} parentField The dot-path of the parent reference.
 * @return {string}
 */
function parentKeyOf(row, parentField) {
	const value = readPath(row, parentField)
	if (value === undefined || value === null || value === '') {
		return ''
	}
	if (typeof value === 'object') {
		const id = value.id ?? value.uuid ?? (value['@self'] && value['@self'].id)
		return id === undefined || id === null ? '' : String(id)
	}
	return String(value)
}

/**
 * Order rows so children follow their parent, and hide the children of a
 * folded parent.
 *
 * @param {object} options The call.
 * @param {Array<object>} options.rows The rows, in display order.
 * @param {string} options.rowKey The row field that identifies a row.
 * @param {string} options.parentField The row field that names the parent row.
 * @param {Iterable<string>} [options.folded] The keys of the parent rows that are folded.
 * @return {{rows: Array<object>, depth: Object<string, number>, childCount: Object<string, number>}}
 *   The visible rows in tree order, the depth of each by key (0 for a root) and
 *   the number of direct children of each parent by key (all children, also when folded).
 * @spec openspec/changes/index-grouping/specs/index-page/spec.md#requirement-an-index-page-folds-child-rows-under-their-parent
 */
export function nestRows({ rows = [], rowKey = 'id', parentField = '', folded = [] } = {}) {
	if (!Array.isArray(rows) || parentField === '' || rows.length === 0) {
		return { rows: Array.isArray(rows) ? rows : [], depth: {}, childCount: {} }
	}
	const foldedKeys = new Set(Array.from(folded, String))
	const byKey = new Map()
	for (const row of rows) {
		const key = String(row[rowKey])
		if (!byKey.has(key)) {
			byKey.set(key, row)
		}
	}

	// A parent link that leads back to the row itself is a cycle: that row is a root.
	const parentOf = new Map()
	for (const [key, row] of byKey) {
		const parentKey = parentKeyOf(row, parentField)
		let cursor = parentKey
		const seen = new Set([key])
		let cyclic = false
		while (cursor !== '' && byKey.has(cursor)) {
			if (seen.has(cursor)) {
				cyclic = true
				break
			}
			seen.add(cursor)
			cursor = parentKeyOf(byKey.get(cursor), parentField)
		}
		parentOf.set(key, !cyclic && parentKey !== '' && byKey.has(parentKey) ? parentKey : '')
	}

	const children = new Map()
	const roots = []
	for (const [key] of byKey) {
		const parentKey = parentOf.get(key)
		if (parentKey === '') {
			roots.push(key)
		} else {
			if (!children.has(parentKey)) {
				children.set(parentKey, [])
			}
			children.get(parentKey).push(key)
		}
	}

	const out = []
	const depth = {}
	const childCount = {}
	const walk = (key, level) => {
		out.push(byKey.get(key))
		depth[key] = level
		const kids = children.get(key) || []
		if (kids.length > 0) {
			childCount[key] = kids.length
		}
		if (foldedKeys.has(key)) {
			return
		}
		for (const kid of kids) {
			walk(kid, level + 1)
		}
	}
	for (const key of roots) {
		walk(key, 0)
	}
	return { rows: out, depth, childCount }
}
