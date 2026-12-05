// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
import { readPath } from './readPath.js'

const TOKEN = /\{(total|count:[^=}|]+=[^}|]*|sum:[^}|]+)((?:\|[^|}]*){2,3})?\}/g

/**
 * The number a count token stands for.
 *
 * @param {string} token The token without braces and forms.
 * @param {number} total The list's total.
 * @param {Array<object>} rows The loaded rows.
 * @return {number} The number.
 */
function countOf(token, total, rows) {
	if (token === 'total') {
		return Number(total)
	}
	if (token.startsWith('count:')) {
		const eq = token.indexOf('=')
		const field = token.slice(6, eq).trim()
		const wanted = token.slice(eq + 1).trim()
		return (rows || []).filter((row) => String(readPath(row, field)) === wanted).length
	}
	const field = token.slice(4).trim()
	return (rows || []).reduce((acc, row) => {
		const value = Number(readPath(row, field))
		return acc + (Number.isFinite(value) ? value : 0)
	}, 0)
}

/**
 * Fill a list label's counts: `{total}` is the list's total, and
 * `{count:<field>=<value>}` the rows whose field reads that value
 * ("{count:status=done} van {total} stappen klaar"), and `{sum:<field>}` the
 * sum of that numeric field over the rows ("{sum:toMark} stukken in {total}
 * opdrachten"; a value that is not a number counts as 0). Both read the rows
 * given, so they are exact when they are the whole list. Other placeholders stay.
 *
 * A token followed by word forms reads the form for its number instead of the
 * number: `{total|opdracht|opdrachten}` (one, other) or
 * `{total|geen opdrachten|opdracht|opdrachten}` (zero, one, other), so every
 * count in one sentence takes its own form ("{sum:toMark}
 * {sum:toMark|stuk|stukken} in {total} {total|opdracht|opdrachten}").
 *
 * @param {string} label The label, already translated.
 * @param {number} total The list's total.
 * @param {Array<object>} rows The loaded rows.
 * @return {string} The text.
 * @spec openspec/changes/widget-header-subtitle-counts/specs/widget-header-subtitle-counts/spec.md#requirement-a-list-can-say-its-counts-under-its-card-title
 * @spec openspec/changes/list-header-sum-token/specs/list-header-sum-token/spec.md#requirement-a-list-header-can-say-the-sum-of-a-field
 * @spec openspec/changes/list-header-word-forms/specs/list-header-word-forms/spec.md#requirement-a-list-header-count-can-pick-its-word-form
 */
export function fillCountLabel(label, total, rows) {
	return String(label).replace(TOKEN, (match, token, forms) => {
		const count = countOf(token, total, rows)
		if (!forms) {
			return String(count)
		}
		const words = forms.slice(1).split('|')
		const [zero, one, other] = words.length === 3 ? words : [null, ...words]
		if (count === 0 && zero !== null) {
			return zero
		}
		return count === 1 ? one : other
	})
}
