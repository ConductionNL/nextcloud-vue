/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * ncWidgetSource: the one place that decides where Nextcloud widget lists
 * and widget items come from. The default is the Dashboard app's OCS API;
 * an app that runs without the Dashboard app points it at its own routes
 * with `setNcWidgetSource`.
 *
 * @module utils/ncWidgetSource
 */

import axios from '@nextcloud/axios'
import { generateOcsUrl } from '@nextcloud/router'

/** @type {{list: ?Function, items: ?Function}} The configured overrides. */
let source = { list: null, items: null }

/**
 * Point the widget components at another source. Each member is an async
 * function; leave one out to keep the Dashboard app API for it.
 *
 * `list()` resolves the registered widgets (an object keyed by id, an array
 * of widgets, or the same inside an OCS envelope).
 * `items({ ids, limit, version })` resolves `{ <widgetId>: { items } }`,
 * plain or inside an OCS envelope.
 *
 * @param {{list?: Function, items?: Function}} config The source functions.
 * @return {void}
 */
export function setNcWidgetSource(config = {}) {
	source = {
		list: typeof config.list === 'function' ? config.list : null,
		items: typeof config.items === 'function' ? config.items : null,
	}
}

/**
 * Back to the Dashboard app API for both (tests).
 *
 * @return {void}
 */
export function resetNcWidgetSource() {
	source = { list: null, items: null }
}

/**
 * Strip the OCS envelope when there is one.
 *
 * @param {*} body A response body or an already unwrapped payload.
 * @return {*} The payload.
 */
function unwrap(body) {
	return body && typeof body === 'object' && body.ocs ? body.ocs.data : body
}

/**
 * Normalise a widget list answer to an object keyed by widget id.
 *
 * @param {*} body The answer of the list source.
 * @return {object|null} The widgets by id, or null when malformed.
 */
function normaliseList(body) {
	let data = unwrap(body)
	if (data && !Array.isArray(data) && Array.isArray(data.widgets)) {
		data = data.widgets
	}
	if (Array.isArray(data)) {
		const keyed = {}
		data.forEach((widget) => {
			if (widget && widget.id) {
				keyed[widget.id] = widget
			}
		})
		return keyed
	}
	return data && typeof data === 'object' ? data : null
}

/**
 * The registered widgets, keyed by id, from the configured source or the
 * Dashboard app API.
 *
 * @return {Promise<object|null>} The widgets by id, or null when malformed.
 */
export async function loadNcWidgetList() {
	if (source.list) {
		return normaliseList(await source.list())
	}
	const response = await axios.get(generateOcsUrl('/apps/dashboard/api/v1/widgets'))
	const data = response && response.data && response.data.ocs ? response.data.ocs.data : null
	// OCS serialises an empty PHP array as `[]`: for the Dashboard API that is unknown, not "no widgets".
	return data && typeof data === 'object' && !Array.isArray(data) ? data : null
}

/**
 * The items of the given widgets from the configured source or the
 * Dashboard app API.
 *
 * @param {object} options The request.
 * @param {string[]} options.ids The widget ids.
 * @param {number} [options.limit] How many items per widget.
 * @param {1|2} [options.version] The Dashboard API version (default source only).
 * @param {string} [options.idsParam] The query parameter of the ids (default source only).
 * @return {Promise<object|Array|null>} `{ <widgetId>: { items } }`, or null when malformed.
 */
export async function loadNcWidgetItems({ ids, limit, version = 1, idsParam = 'widgets' }) {
	if (source.items) {
		const body = await source.items({ ids, limit, version })
		return body ? unwrap(body) : null
	}
	const params = { [idsParam]: idsParam === 'widgets' ? ids : ids[0] }
	if (limit !== undefined) {
		params.limit = limit
	}
	const response = await axios.get(generateOcsUrl(`/apps/dashboard/api/v${version}/widget-items`), { params })
	const body = response && response.data
	return body && body.ocs ? body.ocs.data : null
}
