/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Row reorder that is saved on the records (`reorder: { field }` on an index
 * page): after a row moves, which records need a new value in the position
 * field. Unlike the per-person manual order, this order is shared, because it
 * lives on the records themselves.
 *
 * @module utils/reorderPositions
 * @spec openspec/changes/computed-fields-and-buckets/specs/computed-fields/spec.md
 */

/**
 * The id of a row: its `rowKey`, else `id`, else `@self.id`.
 *
 * @param {object} row The record.
 * @param {string} rowKey The key that identifies a row.
 * @return {string} The id, '' when the row has none.
 */
function idOf(row, rowKey) {
	const id = row?.[rowKey] ?? row?.id ?? row?.['@self']?.id
	return id === undefined || id === null ? '' : String(id)
}

/**
 * The position values to hand out in the new order. When every row already
 * holds a distinct finite number, those same numbers are reused in ascending
 * order, so rows outside the loaded page keep their place around them.
 * Otherwise the rows are numbered 1 to n.
 *
 * @param {Array<object>} rows The rows in their new order.
 * @param {string} field The position field.
 * @return {Array<number>} One value per row, ascending.
 */
function positionSlots(rows, field) {
	const values = rows.map((row) => Number(row?.[field]))
	const usable = values.every((value, index) => rows[index]?.[field] !== null && rows[index]?.[field] !== '' && Number.isFinite(value))
	if (usable && new Set(values).size === values.length) {
		return [...values].sort((a, b) => a - b)
	}
	return rows.map((_row, index) => index + 1)
}

/**
 * The records whose position changes when the rows take the given order.
 *
 * @param {Array<object>} rows The loaded rows, in any order.
 * @param {Array<string>} orderedIds The row ids in their new order.
 * @param {string} field The position field (`reorder.field`).
 * @param {string} [rowKey] The key that identifies a row.
 * @return {Array<{id: string, row: object, value: number}>} The writes to make, in the new order.
 */
export function positionChanges(rows, orderedIds, field, rowKey = 'id') {
	if (typeof field !== 'string' || field === '' || !Array.isArray(rows) || !Array.isArray(orderedIds)) {
		return []
	}
	const byId = new Map(rows.map((row) => [idOf(row, rowKey), row]))
	const ordered = orderedIds.map((id) => byId.get(String(id))).filter(Boolean)
	const slots = positionSlots(ordered, field)
	const changes = []
	ordered.forEach((row, index) => {
		if (Number(row[field]) !== slots[index] || row[field] === null || row[field] === '' || row[field] === undefined) {
			changes.push({ id: idOf(row, rowKey), row, value: slots[index] })
		}
	})
	return changes
}
