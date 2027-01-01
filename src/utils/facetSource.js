/**
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Facets for an object index that come from their own endpoint.
 *
 * `config.facetSource` names an endpoint that answers with dimensions, each
 * with its values, a count per value and the ids the value matches. This
 * module turns that answer into the `{ field: { values: [...] } }` shape
 * `CnFacetSidebar` reads, and works out which row ids stay visible when the
 * user ticks values.
 *
 * @module utils/facetSource
 */

/**
 * Read the dimensions of an endpoint answer into the sidebar's facet shape.
 *
 * Two answer shapes are accepted: `{ dimensions: [{ key, label?, values }] }`
 * and `{ facets: { key: { label?, values } } }`. A value is `{ value, label?,
 * count, ids? }`; a bare scalar value counts as one match.
 *
 * @param {object|null} payload The decoded endpoint answer.
 * @return {object} `{ key: { label?, values: [{ value, label?, count, ids }] } }`, empty when unreadable.
 */
export function facetsFromSource(payload) {
	if (!payload || typeof payload !== 'object') {
		return {}
	}
	let entries = []
	if (Array.isArray(payload.dimensions)) {
		entries = payload.dimensions.map((dimension) => [dimension && dimension.key, dimension])
	} else if (payload.facets && typeof payload.facets === 'object') {
		entries = Object.entries(payload.facets)
	}
	const out = {}
	for (const [key, dimension] of entries) {
		if (typeof key !== 'string' || key === '' || !dimension || !Array.isArray(dimension.values)) {
			continue
		}
		const values = dimension.values.map((raw) => {
			const base = raw && typeof raw === 'object' ? raw : { value: raw }
			const ids = Array.isArray(base.ids) ? base.ids.map(String) : []
			const count = Number.isFinite(Number(base.count)) ? Number(base.count) : ids.length
			return { ...base, count, ids }
		})
		out[key] = typeof dimension.label === 'string' ? { label: dimension.label, values } : { values }
	}
	return out
}

/**
 * The row ids that stay visible for the ticked values, or null for no narrowing.
 *
 * Ticked values of one dimension widen (any of them matches); different
 * dimensions narrow (a row must match every dimension that has a tick).
 *
 * @param {object} facets The result of {@link facetsFromSource}.
 * @param {object} active `{ key: [ticked values] }`.
 * @return {Set<string>|null} The matched ids, or null when nothing is ticked.
 */
export function matchedIds(facets, active) {
	let matched = null
	for (const [key, ticked] of Object.entries(active || {})) {
		const wanted = (Array.isArray(ticked) ? ticked : [ticked]).map(String)
		const dimension = facets && facets[key]
		if (wanted.length === 0 || !dimension) {
			continue
		}
		const ofDimension = new Set()
		for (const entry of dimension.values) {
			if (wanted.includes(String(entry.value))) {
				entry.ids.forEach((id) => ofDimension.add(id))
			}
		}
		matched = matched === null ? ofDimension : new Set([...matched].filter((id) => ofDimension.has(id)))
	}
	return matched
}

/**
 * Keep only the rows whose id is matched.
 *
 * @param {Array<object>} rows The loaded rows.
 * @param {Set<string>|null} ids The ids from {@link matchedIds}, or null to keep all rows.
 * @return {Array<object>} The rows that stay visible.
 */
export function narrowRows(rows, ids) {
	if (ids === null || !Array.isArray(rows)) {
		return rows
	}
	return rows.filter((row) => ids.has(String(row && (row.id ?? row.uuid))))
}

/**
 * The counts the sidebar shows once the user has ticked values: each value's
 * count is the number of its ids that are still visible.
 *
 * @param {object} facets The result of {@link facetsFromSource}.
 * @param {Set<string>|null} ids The ids from {@link matchedIds}, or null for the full counts.
 * @return {object} The facets with the counts recalculated.
 */
export function recountFacets(facets, ids) {
	if (ids === null) {
		return facets
	}
	const out = {}
	for (const [key, dimension] of Object.entries(facets || {})) {
		out[key] = {
			...dimension,
			values: dimension.values.map((entry) => ({ ...entry, count: entry.ids.filter((id) => ids.has(id)).length })),
		}
	}
	return out
}
