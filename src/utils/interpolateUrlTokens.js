/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 */

/**
 * Interpolate `@page.<key>` / `@workspace.<key>` / `@config.<key>` /
 * `@objectId` / `@object.<path>` (a field, or a path under `@self` such as `@object.@self.uri`, with an optional `|origin` filter that keeps only `https://host`) tokens inside a URL string against the
 * token context. `@page.*` is an alias for `@workspace.*` (both read the
 * page-level workspace context). Unresolved tokens collapse to an empty
 * string so a half-built URL never sends a literal `@page.period`.
 *
 * @param {string} str The raw URL (or any string) to interpolate.
 * @param {{objectId?: (string|number), object?: object, workspace?: object, config?: object, range?: object}} [ctx] The token context.
 * @return {string} The interpolated string.
 */
export function interpolateUrlTokens(str, ctx) {
	if (typeof str !== 'string') {
		return str
	}
	const c = ctx || {}
	const workspace = c.workspace || {}
	const config = c.config || {}
	return str.replace(/@(page|workspace)\.([A-Za-z0-9_]+)/g, (_, _ns, key) => {
		const v = workspace[key]
		return (v === undefined || v === null) ? '' : String(v)
	}).replace(/@config\.([A-Za-z0-9_]+)/g, (_, key) => {
		const v = config[key]
		return (v === undefined || v === null) ? '' : String(v)
	}).replace(/@range\.([A-Za-z0-9_]+)/g, (_, key) => {
		const v = c.range && c.range[key]
		return (v === undefined || v === null) ? '' : String(v)
	}).replace(/@objectId/g, () => {
		const id = c.objectId
		return (id === undefined || id === null) ? '' : String(id)
	}).replace(/@object\.(@self(?:\.[A-Za-z0-9_]+)+|[A-Za-z0-9_]+)(\|origin)?/g, (_, path, filter) => {
		const v = readObjectPath(c.object, path)
		if (v === undefined || v === null || v === '') {
			return ''
		}
		return filter ? originOf(String(v)) : String(v)
	})
}

/**
 * Read a dotted path (`id`, `@self.uri`) from a record.
 *
 * @param {object|undefined} object The record.
 * @param {string} path The dotted path; a segment may start with `@` (`@self`).
 * @return {unknown} The value, or undefined when any segment is missing.
 */
function readObjectPath(object, path) {
	let value = object
	for (const key of path.split('.')) {
		if (value === undefined || value === null || typeof value !== 'object') {
			return undefined
		}
		value = value[key]
	}
	return value
}

/**
 * The origin (`https://host:port`) of an absolute URL, or '' when it is not one.
 *
 * @param {string} url The URL.
 * @return {string} The origin.
 */
function originOf(url) {
	const match = /^(https?:\/\/[^/?#\s]+)/i.exec(url)
	return match ? match[1] : ''
}

/** Every token `interpolateUrlTokens` fills, so each can be checked on its own. */
const URL_TOKEN = /@(?:(?:page|workspace|config|range)\.[A-Za-z0-9_]+|objectId|object\.(?:@self(?:\.[A-Za-z0-9_]+)+|[A-Za-z0-9_]+)(?:\|origin)?)/g

/**
 * Whether a URL template has a token that the context leaves empty, so the
 * address built from it would point nowhere.
 *
 * @param {string} str The raw URL template.
 * @param {object} [ctx] The token context, as for {@link interpolateUrlTokens}.
 * @return {boolean} True when at least one token fills to an empty string.
 */
export function hasEmptyUrlToken(str, ctx) {
	if (typeof str !== 'string') {
		return false
	}
	return (str.match(URL_TOKEN) || []).some((token) => interpolateUrlTokens(token, ctx) === '')
}
