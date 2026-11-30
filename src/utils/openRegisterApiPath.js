/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 */

import { getCapabilities } from '@nextcloud/capabilities'

/**
 * Where OpenRegister's routes start, below the webroot and `/index.php`.
 *
 * @type {string}
 */
const APP_API = '/apps/openregister/api/'

/**
 * Paths that OpenRegister serves without a `/api/v1/` alias, as the patterns
 * of its `ApiPathAliases` (already versioned) and `StandardProtocolPaths`
 * (MCP, GraphQL, WFS, calendar feeds, metrics, health, federation). Each is
 * matched against the path after `/apps/openregister/api/`.
 *
 * @type {RegExp[]}
 */
const UNALIASED = [
	/^v[0-9]{1,3}(?:\/|$)/i,
	/^[a-z0-9-]+\/v[0-9]{1,3}(?:\/|$)/i,
	/^mcp(?:\/|$)/,
	/^graphql(?:\/|$)/,
	/^geo\/[^/]+\/[^/]+\/wfs$/,
	/^public\/calendar-feeds\//,
	/^metrics$/,
	/^health$/,
	/^federation\//,
]

/**
 * Paths whose name changed, over the path after `/apps/openregister/api/`.
 * The old name gets no alias; the new one has.
 *
 * @type {Array<[RegExp, string]>}
 */
const RENAMED = [
	[/^(objects\/[^/]+\/[^/]+\/[^/]+)\/filesMultipart$/, '$1/files-multipart'],
]

/**
 * The versioned prefix OpenRegister published, once it has been read.
 *
 * @type {string|null|undefined}
 */
let versionedPrefix

/**
 * The prefix of OpenRegister's versioned API paths (`/api/v1`), when the
 * instance's OpenRegister publishes one in its platform capability
 * (`openregister.platform.apiPath`, REQ-OAS-PATH-002). An OpenRegister from
 * before the `/api/v1` aliases publishes none, and its callers keep the
 * unversioned paths. Read once per page; a page without capabilities is asked
 * again on the next call.
 *
 * @return {string|null} The prefix, or null when the instance has no versioned paths.
 */
export function openRegisterVersionedPrefix() {
	if (versionedPrefix !== undefined) {
		return versionedPrefix
	}
	let capabilities
	try {
		capabilities = getCapabilities()
	} catch {
		return null
	}
	if (!capabilities || typeof capabilities !== 'object') {
		return null
	}
	const path = capabilities.openregister?.platform?.apiPath
	versionedPrefix = (typeof path === 'string' && /^\/api\/v[0-9]{1,3}$/.test(path)) ? path : null
	return versionedPrefix
}

/**
 * Forget the prefix read from the capabilities. For tests.
 *
 * @return {void}
 */
export function resetOpenRegisterVersionedPrefix() {
	versionedPrefix = undefined
}

/**
 * The URL an OpenRegister API request should go to: a deprecated unversioned
 * path (`.../apps/openregister/api/objects/...`) becomes its `/api/v1/`
 * successor when the instance serves one, by the same rule as OpenRegister's
 * `ApiPathAliases::successorOf`. Everything else comes back unchanged: other
 * apps' URLs, paths that get no alias, already versioned paths, and every path
 * on an OpenRegister that publishes no versioned prefix. Whatever precedes the
 * app root (origin, webroot, `/index.php`) and the query string are kept.
 *
 * @param {string} url A request URL or path.
 * @return {string} The URL to request.
 */
export function openRegisterApiPath(url) {
	if (typeof url !== 'string') {
		return url
	}
	const at = url.indexOf(APP_API)
	if (at === -1) {
		return url
	}
	const prefix = openRegisterVersionedPrefix()
	if (prefix === null) {
		return url
	}
	const head = url.slice(0, at + APP_API.length)
	const rest = url.slice(at + APP_API.length)
	const cut = rest.search(/[?#]/)
	let path = cut === -1 ? rest : rest.slice(0, cut)
	const tail = cut === -1 ? '' : rest.slice(cut)
	if (path === '' || UNALIASED.some((pattern) => pattern.test(path))) {
		return url
	}
	for (const [pattern, replacement] of RENAMED) {
		path = path.replace(pattern, replacement)
	}
	return head.slice(0, -'api/'.length) + prefix.slice(1) + '/' + path + tail
}
