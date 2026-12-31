/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The page a search result opens, from its source's manifest `route`.
 */
import { readPath } from './readPath.js'

/**
 * A value of the found row for a `{path}` placeholder: `{id}` reads the row's
 * id or `@self.id`, any other path reads the row by dot-path.
 *
 * @param {object} row The found row.
 * @param {string} path The placeholder path.
 * @return {string} The value, or '' when the row has none.
 */
function rowValue(row, path) {
	const value = path === 'id' ? (row.id ?? readPath(row, '@self.id')) : readPath(row, path)
	return value === undefined || value === null ? '' : String(value)
}

/**
 * Fill every `{path}` in a template from the row.
 *
 * @param {unknown} template The template, a value that is not a string is kept.
 * @param {object} row The found row.
 * @return {unknown} The filled value, or null when a placeholder has no value.
 */
function fill(template, row) {
	if (typeof template !== 'string') {
		return template
	}
	let missing = false
	const filled = template.replace(/\{([\w.@]+)\}/g, (match, path) => {
		const value = rowValue(row, path)
		if (value === '') {
			missing = true
		}
		return value
	})
	return missing ? null : filled
}

/**
 * The route a found row opens. A string `route` names the page and passes the
 * row's id as `id`. An object `{ name?, nameField?, nameMap?, params?, query? }`
 * picks the page by name, or by the value of `nameField` on the row through
 * `nameMap` (`'*'` for every other value; an entry is a page name or a
 * `{ name, params?, query? }` that replaces the shared `params` and `query`
 * for that value), and fills `params` and `query` from
 * the row with `{path}` placeholders (`{id}` is the row's id). A required
 * param without a value leaves the result without a route; a query value
 * without one is dropped.
 *
 * @param {string|object|null} route The source's `route`.
 * @param {object} row The found row.
 * @return {object|null} A vue-router location, or null.
 * @spec openspec/changes/search-url-source/specs/search-page/spec.md#requirement-a-search-source-can-name-an-endpoint
 */
export function searchSourceRoute(route, row) {
	if (!row || typeof row !== 'object') {
		return null
	}
	if (typeof route === 'string') {
		const id = rowValue(row, 'id')
		return route !== '' && id !== '' ? { name: route, params: { id } } : null
	}
	if (!route || typeof route !== 'object') {
		return null
	}
	let name = route.name
	let shape = route
	if (typeof route.nameField === 'string' && route.nameMap && typeof route.nameMap === 'object') {
		const key = rowValue(row, route.nameField)
		const picked = Object.hasOwn(route.nameMap, key) ? route.nameMap[key] : route.nameMap['*']
		if (picked && typeof picked === 'object') {
			name = picked.name
			shape = { params: picked.params ?? route.params, query: picked.query ?? route.query }
		} else {
			name = picked
		}
	}
	if (typeof name !== 'string' || name === '') {
		return null
	}
	const location = { name }
	const params = shape.params && typeof shape.params === 'object' ? shape.params : { id: '{id}' }
	location.params = {}
	for (const [key, template] of Object.entries(params)) {
		const value = fill(template, row)
		if (value === null || value === '') {
			return null
		}
		location.params[key] = value
	}
	if (shape.query && typeof shape.query === 'object') {
		const query = {}
		for (const [key, template] of Object.entries(shape.query)) {
			const value = fill(template, row)
			if (value !== null && value !== '') {
				query[key] = value
			}
		}
		if (Object.keys(query).length > 0) {
			location.query = query
		}
	}
	return location
}
