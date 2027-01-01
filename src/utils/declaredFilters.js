/**
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The page-level `filters` declaration of an object index: a short list of
 * filters (search, year, number range, date range) that becomes the sidebar's
 * filter fields, so the existing filter controls, the address handling and
 * the query all work on them without a custom page.
 *
 * @module utils/declaredFilters
 */

/** The filter types a page can declare, and the sidebar field each one stands for. */
const FIELD_OF_TYPE = {
	search: { type: 'string' },
	year: { type: 'integer' },
	'number-range': { type: 'number', inputControl: 'range' },
	'date-range': { type: 'string', format: 'date', inputControl: 'date-range' },
}

/**
 * Turn the declared filters into sidebar filter fields.
 *
 * An entry is `{ field, type, label? }`; one with no field or an unknown type is dropped.
 *
 * @param {Array<{field: string, type: string, label?: string}>|null} filters The declared filters.
 * @return {object} `{ field: { facetable: true, title?, type, ... } }`, empty when none is usable.
 */
export function filtersToFields(filters) {
	const out = {}
	for (const entry of Array.isArray(filters) ? filters : []) {
		const shape = entry && FIELD_OF_TYPE[entry.type]
		if (!shape || typeof entry.field !== 'string' || entry.field === '') {
			continue
		}
		out[entry.field] = { facetable: true, ...(typeof entry.label === 'string' ? { title: entry.label } : {}), ...shape }
	}
	return out
}
