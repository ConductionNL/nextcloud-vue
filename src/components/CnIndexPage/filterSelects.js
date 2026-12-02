// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2

/**
 * The index page's filter selects (`filterSelects`): "Case type: All" pickers
 * before the search field, each setting the page filter on one field.
 *
 * @module components/CnIndexPage/filterSelects
 * @spec openspec/changes/index-page-filter-selects/specs/index-page/spec.md#requirement-an-index-page-can-filter-on-a-field-with-a-select-before-the-search
 */

/**
 * The usable entries of `filterSelects`: objects naming a field.
 *
 * @param {unknown} selects The prop.
 * @return {Array<object>} The entries, empty without any.
 */
export function filterSelectEntriesOf(selects) {
	if (!Array.isArray(selects)) {
		return []
	}
	return selects.filter((entry) => entry !== null && typeof entry === 'object' && typeof entry.field === 'string' && entry.field !== '')
}

/**
 * The options one select declares, else the field's schema enum, each
 * `{ value, label }` with a non-empty string value.
 *
 * @param {object} entry One entry of `filterSelects`.
 * @param {object|null} property The field's schema property.
 * @return {Array<{value: string, label: string}>|null} The options, null when neither is declared (a referenced field loads them).
 */
export function declaredFilterSelectOptions(entry, property) {
	const declared = Array.isArray(entry?.options) ? entry.options : null
	const enumValues = Array.isArray(property?.enum) ? property.enum : null
	const raw = declared || enumValues
	if (!raw) {
		return null
	}
	return raw
		.map((option) => (option !== null && typeof option === 'object' ? option : { value: option }))
		.filter((option) => option.value !== undefined && option.value !== null && option.value !== '')
		.map((option) => ({ value: String(option.value), label: String(option.label ?? option.value) }))
}

/**
 * The value chosen now for one field: the first value of the page filter on it.
 *
 * @param {unknown} current The page filter's value for the field.
 * @return {string} The value, '' for none (All).
 */
export function chosenFilterSelectValue(current) {
	const first = Array.isArray(current) ? current[0] : current
	return first === undefined || first === null ? '' : String(first)
}
