/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Resolve the top-level properties of an OpenRegister schema, so the widget
 * config forms can offer field DROPDOWNS instead of free-text.
 *
 * Read from the schema definition (`GET /api/schemas/{schema}?register=`), so
 * a property that the first object leaves empty is still offered (#3250).
 * Only when the schema cannot be read, or declares no properties, one object
 * is sampled (`?_limit=1`) and its non-`@self` keys are used, as before.
 * Cached per `register/schema` for the page lifetime.
 *
 * @module utils/fetchSchemaProperties
 */

import { propertyTitle } from './propertyTitle.js'

/** @type {Map<string, Promise<Array<{key: string, title: string, type: string|null, format: string|null}>>>} per-(register/schema) cache. */
const _cache = new Map()

/**
 * Load the axios instance and the URL builder lazily (keeps the util cheap to import).
 *
 * @return {Promise<{axios: object, generateUrl: (path: string, params?: object) => string}>}
 */
async function http() {
	const [{ default: axios }, { generateUrl }] = await Promise.all([
		import('@nextcloud/axios'),
		import('@nextcloud/router'),
	])
	return { axios, generateUrl }
}

/**
 * The properties a schema definition declares, in its own order.
 *
 * @param {object|null} definition The schema as the API answers it.
 * @return {Array<{key: string, title: string, type: string|null, format: string|null}>}
 */
function fromDefinition(definition) {
	const properties = definition && definition.properties && typeof definition.properties === 'object' && !Array.isArray(definition.properties)
		? definition.properties
		: {}
	return Object.entries(properties).map(([key, prop]) => {
		const p = prop && typeof prop === 'object' ? prop : {}
		return {
			key,
			title: propertyTitle(p, key),
			type: typeof p.type === 'string' ? p.type : null,
			format: typeof p.format === 'string' ? p.format : null,
		}
	})
}

/**
 * Read every property of a register + schema, uncached.
 *
 * @param {string} register The register slug.
 * @param {string} schema The schema slug.
 * @return {Promise<Array<{key: string, title: string, type: string|null, format: string|null}>>}
 */
async function readProperties(register, schema) {
	const { axios, generateUrl } = await http()
	try {
		// A slug is not a namespace: name the register so an instance where two
		// apps own a schema of that slug answers this register's one (#725).
		const res = await axios.get(generateUrl('/apps/openregister/api/schemas/{schema}', { schema }), { params: { register } })
		const declared = fromDefinition(res && res.data)
		if (declared.length > 0) {
			return declared
		}
	} catch {
		// Fall through to sampling an object.
	}
	try {
		const url = generateUrl('/apps/openregister/api/objects/{register}/{schema}', { register, schema })
		const res = await axios.get(url, { params: { _limit: 1 } })
		const first = ((res && res.data && res.data.results) || [])[0] || {}
		return Object.keys(first).map((key) => ({ key, title: key, type: null, format: null }))
	} catch {
		return []
	}
}

/**
 * Fetch the properties of a register + schema with their title, type and
 * format (cached), for a picker that filters on type (a date field) or shows
 * the property's name instead of its key.
 *
 * `id` and `@`-keys are left out unless `includeId` asks for `id`.
 *
 * @param {string} register The register slug.
 * @param {string} schema The schema slug.
 * @param {object} [options] Options.
 * @param {boolean} [options.includeId] Keep the `id` field in the result.
 * @return {Promise<Array<{key: string, title: string, type: string|null, format: string|null}>>} Empty when unresolved.
 */
export async function fetchSchemaPropertyDetails(register, schema, options = {}) {
	if (!register || !schema) {
		return []
	}
	const { includeId = false } = options
	const key = `${register}/${schema}`
	if (!_cache.has(key)) {
		const read = readProperties(register, schema).then((list) => {
			// A read that found nothing is not kept: the next form asks again.
			if (list.length === 0) {
				_cache.delete(key)
			}
			return list
		})
		_cache.set(key, read)
	}
	const all = await _cache.get(key)
	return all.filter((p) => !p.key.startsWith('@') && (includeId || p.key !== 'id'))
}

/**
 * Fetch the property names for a register + schema (cached).
 *
 * `id` is excluded by default — most consumers (chart / stat / object-list field
 * pickers) never want to plot or group by it. The data widget's property
 * configurator passes `{ includeId: true }` so the user can also show/hide the
 * `id` column it renders.
 *
 * @param {string} register The register slug.
 * @param {string} schema The schema slug.
 * @param {object} [options] Options.
 * @param {boolean} [options.includeId] Keep the `id` field in the result.
 * @return {Promise<string[]>} The top-level field names (empty when unresolved).
 */
export async function fetchSchemaProperties(register, schema, options = {}) {
	return (await fetchSchemaPropertyDetails(register, schema, options)).map((p) => p.key)
}

/**
 * Forget every cached read (tests).
 */
export function clearSchemaPropertiesCache() {
	_cache.clear()
}
