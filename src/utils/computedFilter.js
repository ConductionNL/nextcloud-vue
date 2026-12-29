/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Quick filters over a computed column: the stored data has no field to filter
 * on, so the rows are filtered here by the value `compute` derives from them.
 *
 * @module utils/computedFilter
 * @spec openspec/changes/computed-fields-and-buckets/specs/computed-fields/spec.md
 */
import { computeField } from './computeField.js'

/**
 * The text a row shows in a computed column, '' when it has no value.
 *
 * @param {object} row The record.
 * @param {object} column A column with a `compute` object.
 * @return {string} The computed value as text.
 */
export function computedColumnText(row, column) {
	if (!column || typeof column.compute !== 'object' || column.compute === null) {
		return ''
	}
	const value = computeField(row, column.compute)
	return value === null || value === undefined ? '' : String(value)
}

/**
 * The distinct non-empty values of a computed column over the rows, sorted,
 * as `{ value, label }` options for a filter select.
 *
 * @param {Array<object>} rows The loaded records.
 * @param {object} column A column with a `compute` object.
 * @return {Array<{value: string, label: string}>} The options.
 */
export function computedFilterOptions(rows, column) {
	const seen = new Set()
	for (const row of Array.isArray(rows) ? rows : []) {
		const text = computedColumnText(row, column)
		if (text !== '') {
			seen.add(text)
		}
	}
	return [...seen]
		.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
		.map((text) => ({ value: text, label: text }))
}

/**
 * The rows whose computed value is one of the chosen values. No chosen value
 * keeps every row.
 *
 * @param {Array<object>} rows The loaded records.
 * @param {object} column A column with a `compute` object.
 * @param {string|Array<string>|null} chosen The chosen value or values.
 * @return {Array<object>} The matching rows.
 */
export function filterRowsByComputed(rows, column, chosen) {
	const list = Array.isArray(rows) ? rows : []
	const wanted = (Array.isArray(chosen) ? chosen : [chosen])
		.filter((value) => value !== undefined && value !== null && value !== '')
		.map(String)
	if (wanted.length === 0) {
		return list
	}
	return list.filter((row) => wanted.includes(computedColumnText(row, column)))
}
