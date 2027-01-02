// SPDX-License-Identifier: EUPL-1.2
// SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>

/**
 * Route tokens inside a URL string: `:name`, `{name}` and `@route.name` take the
 * route parameter of that name, URL-encoded. The forms a manifest `filter`
 * already reads, so `collectionUrl: "/apps/opencatalogi/api/:catalogSlug"`
 * follows the address.
 *
 * @module utils/resolveRouteUrlTokens
 */

const TOKEN_RE = /@route\.([A-Za-z][A-Za-z0-9_-]*)|\{([A-Za-z][A-Za-z0-9_-]*)\}|(?<![A-Za-z0-9_])(?<![A-Za-z]:\/)\/?:([A-Za-z][A-Za-z0-9_]*)/g

/**
 * Fill the route tokens of a URL.
 *
 * @param {string} url The URL, possibly with tokens.
 * @param {object|null|undefined} params The route params (`$route.params`).
 * @return {string|null} The URL, or null when a token has no value. An empty string stays empty.
 */
export function resolveRouteUrlTokens(url, params) {
	if (typeof url !== 'string' || url === '') {
		return typeof url === 'string' ? url : null
	}
	let missing = false
	const out = url.replace(TOKEN_RE, (whole, sentinel, braced, colon) => {
		const name = sentinel || braced || colon
		const value = params ? params[name] : undefined
		if (value === undefined || value === null || value === '') {
			missing = true
			return whole
		}
		const text = encodeURIComponent(String(Array.isArray(value) ? value.join(',') : value))
		return whole.startsWith('/') ? `/${text}` : text
	})
	return missing ? null : out
}

/**
 * Whether a URL carries a route token.
 *
 * @param {string} url The URL.
 * @return {boolean} True when it names at least one token.
 */
export function hasRouteUrlTokens(url) {
	if (typeof url !== 'string') {
		return false
	}
	TOKEN_RE.lastIndex = 0
	const found = TOKEN_RE.test(url)
	TOKEN_RE.lastIndex = 0
	return found
}
