/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/**
 * The value of the entry in one of a row's list fields that matches: a
 * column `fromList: { element, match, value }` reads `row[element]`, takes
 * the first entry whose fields equal every `match` pair, and answers that
 * entry's `value` field (default `value`). A case keeps the answers of its
 * case type's own fields as `properties: [{ name, value }]`, so a column
 * over one such field is `{ element: 'properties', match: { name: 'wijk' } }`.
 *
 * @param {object} row The row.
 * @param {{element: string, match?: object, value?: string}} spec The column's `fromList`.
 * @return {unknown} The value, or undefined when no entry matches.
 * @spec openspec/specs/index-page/spec.md#requirement-a-scope-can-show-a-column-for-a-field-of-the-type-it-picks
 */
export function valueFromList(row, spec) {
	if (!row || typeof row !== 'object' || !spec || typeof spec.element !== 'string' || spec.element === '') {
		return undefined
	}
	const list = row[spec.element]
	if (!Array.isArray(list)) {
		return undefined
	}
	const match = spec.match && typeof spec.match === 'object' ? Object.entries(spec.match) : []
	const entry = list.find((item) => item && typeof item === 'object'
		&& match.every(([key, wanted]) => String(item[key]) === String(wanted)))
	if (!entry) {
		return undefined
	}
	const valueKey = typeof spec.value === 'string' && spec.value !== '' ? spec.value : 'value'
	return entry[valueKey]
}
