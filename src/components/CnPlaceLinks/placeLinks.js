/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Paths, addresses and reference resolution for links to places in the same
 * Nextcloud, as CnPlaceLinks stores and shows them.
 *
 * @spec openspec/changes/agenda-item-links/specs/agenda-item-links/spec.md
 */
import axios from '@nextcloud/axios'
import { generateOcsUrl, generateUrl, getRootUrl } from '@nextcloud/router'

/**
 * Whether a stored path is a path on this instance. Anything else (another
 * site, a `javascript:` address, a protocol-relative `//host`) is not.
 *
 * @param {string} path The stored path.
 * @return {boolean} True for a path under the web root.
 */
export function isPlacePath(path) {
	return typeof path === 'string' && path.startsWith('/') && !path.startsWith('//') && !path.startsWith('/\\')
}

/**
 * The short form of a Files address: `/apps/files/<view>/<id>?dir=…`,
 * `/apps/files/?fileid=<id>` and `/index.php/f/<id>` all become `/f/<id>`,
 * the form Nextcloud's file reference provider recognises. Any other path is
 * returned as it is.
 *
 * @param {string} path A path relative to the web root, query included.
 * @return {string} The path, shortened when it is a Files address.
 */
export function canonicalPlacePath(path) {
	if (typeof path !== 'string') {
		return path
	}
	const match = path.match(/^(?:\/index\.php)?(?:\/apps\/files(?:\/[a-z-]+(?:\/(\d+))?)?\/?|\/f\/(\d+))(?:\?([^#]*))?(?:#.*)?$/)
	if (!match) {
		return path
	}
	const query = new URLSearchParams(match[3] ?? '')
	const openfile = query.get('openfile')
	const id = match[2]
		?? match[1]
		?? (/^\d+$/.test(query.get('fileid') ?? '') ? query.get('fileid') : null)
		?? (/^\d+$/.test(openfile ?? '') ? openfile : null)
	return id ? `/f/${id}` : path
}

/**
 * The address of a stored path, as the browser opens it. A page path goes
 * through `generateUrl`, so it gets `/index.php` when the instance has no
 * pretty URLs; a path to a PHP entry point (`/remote.php/…`) only gets the
 * web root.
 *
 * @param {string} path The stored path.
 * @return {string|null} The address, or null when the path is not a place on this instance.
 */
export function placeLinkHref(path) {
	if (!isPlacePath(path)) {
		return null
	}
	if (/^\/[^/?#]+\.php(?:[/?#]|$)/.test(path)) {
		return getRootUrl() + path
	}
	return generateUrl(path)
}

/**
 * The absolute address Nextcloud's reference resolver is asked about for a
 * stored path.
 *
 * @param {string} path The stored path.
 * @return {string} The absolute address.
 */
export function referenceAddressOf(path) {
	return window.location.origin + placeLinkHref(canonicalPlacePath(path))
}

/**
 * Resolve the references of several stored paths in one request, as the
 * signed-in viewer. It is a POST, so the browser never answers it from a
 * response it cached for another user (the GET variant is sent with
 * `Cache-Control: private, max-age=3600, immutable`).
 *
 * @param {Array<string>} paths The stored paths.
 * @return {Promise<{[path: string]: (object|null)}>} Each path's reference; null when none resolved or the request failed.
 */
export async function resolvePlaceReferences(paths) {
	const unique = [...new Set((paths ?? []).filter(isPlacePath))]
	const result = Object.fromEntries(unique.map((path) => [path, null]))
	if (unique.length === 0) {
		return result
	}
	const addresses = unique.map(referenceAddressOf)
	try {
		const response = await axios.post(generateOcsUrl('/references/resolve'), {
			references: addresses,
			limit: addresses.length,
		})
		const references = response?.data?.ocs?.data?.references ?? {}
		unique.forEach((path, index) => {
			result[path] = references[addresses[index]] ?? null
		})
	} catch {
		// Without an answer every link stays a plain link (REQ-AIL-005).
	}
	return result
}
