/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * `navigateOn` on a modal registry entry: where the reader goes when the
 * modal reports it finished, e.g. to the record it just created.
 *
 * @module utils/modalNavigateOn
 */

import { readPath } from './readPath.js'

const PAYLOAD_TOKEN = '@payload.'

/**
 * Work out the route to open for a modal event.
 *
 * `params` values written `@payload.<path>` read that path off the event
 * payload; `@payload.id` falls back to the payload's `uuid`. Any other value
 * is used as written. A param that cannot be read gives no route, so the
 * reader stays where they are.
 *
 * @param {{event: string, route: string, params?: Object<string, string>}} navigateOn The registry entry's `navigateOn`.
 * @param {unknown} payload The payload the modal emitted with the event.
 * @return {{name: string, params: Object<string, string>}|null} The route location, or null to stay.
 */
export function resolveModalNavigateTarget(navigateOn, payload) {
	if (!navigateOn || typeof navigateOn.route !== 'string' || navigateOn.route === '') {
		return null
	}

	const params = {}
	for (const [key, raw] of Object.entries(navigateOn.params || {})) {
		if (typeof raw === 'string' && raw.startsWith(PAYLOAD_TOKEN)) {
			const path = raw.slice(PAYLOAD_TOKEN.length)
			let value = readPath(payload, path)
			if ((value === undefined || value === null || value === '') && path === 'id') {
				value = readPath(payload, 'uuid')
			}
			if (value === undefined || value === null || value === '') {
				return null
			}
			params[key] = String(value)
		} else {
			params[key] = raw
		}
	}

	return { name: navigateOn.route, params }
}
