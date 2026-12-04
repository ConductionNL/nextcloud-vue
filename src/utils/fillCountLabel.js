// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
import { readPath } from './readPath.js'

/**
 * Fill a list label's counts: `{total}` is the list's total, and
 * `{count:<field>=<value>}` the rows whose field reads that value
 * ("{count:status=done} van {total} stappen klaar"), and `{sum:<field>}` the
 * sum of that numeric field over the rows ("{sum:toMark} stukken in {total}
 * opdrachten"; a value that is not a number counts as 0). Both read the rows
 * given, so they are exact when they are the whole list. Other placeholders stay.
 *
 * @param {string} label The label, already translated.
 * @param {number} total The list's total.
 * @param {Array<object>} rows The loaded rows.
 * @return {string} The text.
 * @spec openspec/changes/widget-header-subtitle-counts/specs/widget-header-subtitle-counts/spec.md#requirement-a-list-can-say-its-counts-under-its-card-title
 * @spec openspec/changes/list-header-sum-token/specs/list-header-sum-token/spec.md#requirement-a-list-header-can-say-the-sum-of-a-field
 */
export function fillCountLabel(label, total, rows) {
	return String(label)
		.replace(/\{total\}/g, String(total))
		.replace(/\{count:([^=}]+)=([^}]*)\}/g, (match, field, value) => {
			const wanted = value.trim()
			return String((rows || []).filter((row) => String(readPath(row, field.trim())) === wanted).length)
		})
		.replace(/\{sum:([^}]+)\}/g, (match, field) => {
			const sum = (rows || []).reduce((acc, row) => {
				const value = Number(readPath(row, field.trim()))
				return acc + (Number.isFinite(value) ? value : 0)
			}, 0)
			return String(sum)
		})
}
