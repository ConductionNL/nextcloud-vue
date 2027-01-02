// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2

/**
 * The index page's filter selects (`filterSelects`): "Case type: All" pickers
 * before the search field, each setting the page filter on one field.
 *
 * @module components/CnIndexPage/filterSelects
 * @spec openspec/changes/archive/2026-12-05-index-page-filter-selects/specs/index-page/spec.md#requirement-an-index-page-can-filter-on-a-field-with-a-select-before-the-search
 */

import { fillTemplate } from '../../utils/fillTemplate.js'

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
 * The label of one referenced record in a select: the source's
 * `labelTemplate` (`{firstName} {lastName}`) when it gives text, else its
 * `labelField` (default `title`), then `name`, `title` and the id.
 *
 * @param {object} row The referenced record.
 * @param {object|null} source The entry's `source`.
 * @param {string} id The record's id, the last resort.
 * @return {string} The label.
 */
export function filterSelectRowLabel(row, source, id) {
	const template = typeof source?.labelTemplate === 'string' ? source.labelTemplate : ''
	const templated = template !== '' ? fillTemplate(template, row || {}).trim() : ''
	if (templated !== '') {
		return templated
	}
	const labelField = source?.labelField || 'title'
	return String(row?.[labelField] ?? row?.name ?? row?.title ?? id)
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

/**
 * The kinds of `filterSelects` entry that set no field: `quickFilters` picks
 * the page's quick filter (a "Status: Open" select over the state tabs),
 * `sort` picks the order from its declared options ("Sort: Deadline").
 */
export const FILTER_SELECT_KINDS = ['quickFilters', 'sort']

/**
 * Every drawable entry of `filterSelects`, in order: the field entries and
 * the entries of a known `kind`.
 *
 * @param {unknown} selects The prop.
 * @return {Array<object>} The entries, empty without any.
 */
export function filterSelectControlEntriesOf(selects) {
	if (!Array.isArray(selects)) {
		return []
	}
	return selects.filter((entry) => {
		if (entry === null || typeof entry !== 'object') {
			return false
		}
		if (FILTER_SELECT_KINDS.includes(entry.kind)) {
			return true
		}
		return typeof entry.field === 'string' && entry.field !== ''
	})
}

/**
 * The value a `sort` select shows: the first declared option whose first
 * key and direction are the list's current first key and direction.
 *
 * @param {Array<{value: string, keys: Array<{key: string, order: string}>}>} options The select's options with their keys.
 * @param {Array<{key: string, order: string}>} current The list's current order.
 * @return {string} The option's value, '' when none matches.
 */
export function chosenSortSelectValue(options, current) {
	const first = Array.isArray(current) ? current[0] : null
	if (!first || !first.key) {
		return ''
	}
	const match = (options || []).find((option) => {
		const key = option.keys && option.keys[0]
		return key && key.key === first.key && (key.order || 'asc') === (first.order || 'asc')
	})
	return match ? match.value : ''
}
