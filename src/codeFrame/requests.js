/**
 * @copyright Copyright (c) 2026 Conduction B.V. <info@conduction.nl>
 * @license EUPL-1.2
 *
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 */

/**
 * The frame asks, the page decides (sandboxed-code-frame, design D6): what a
 * checked `navigate`, `notice` or `setField` request from a code frame may do.
 *
 * @spec openspec/changes/sandboxed-code-frame/specs/code-frame/spec.md#requirement-the-frame-asks-the-page-decides
 */

/** The longest notice a frame may show. */
export const CODE_FRAME_NOTICE_MAX = 200

/** The shortest time between two notices of one frame, in milliseconds. */
export const CODE_FRAME_NOTICE_INTERVAL_MS = 2000

/**
 * The route parameter names of a manifest route (`/assets/:id` gives `id`).
 *
 * @param {string} route The route.
 * @return {string[]} The names.
 */
function routeParams(route) {
	return typeof route === 'string' ? Array.from(route.matchAll(/:([A-Za-z_]\w*)/g), (m) => m[1]) : []
}

/**
 * Whether a value matches a JSON Schema property's type.
 *
 * @param {unknown} value The value.
 * @param {object} property The schema property.
 * @return {boolean} True when it matches (or the property declares no type).
 */
function matchesType(value, property) {
	const types = Array.isArray(property.type) ? property.type : (property.type ? [property.type] : [])
	if (types.length === 0) {
		return true
	}
	return types.some((type) => {
		switch (type) {
			case 'string': return typeof value === 'string'
			case 'number': return typeof value === 'number' && Number.isFinite(value)
			case 'integer': return Number.isInteger(value)
			case 'boolean': return typeof value === 'boolean'
			case 'array': return Array.isArray(value)
			case 'object': return value !== null && typeof value === 'object' && !Array.isArray(value)
			case 'null': return value === null
			default: return false
		}
	})
}

/**
 * Make the handler for one frame's checked requests.
 *
 * @param {object} options What the page offers.
 * @param {() => object|null} options.manifest The app manifest (for `navigate`).
 * @param {(location: {name: string, params: object}) => unknown} options.navigate Pushes a route.
 * @param {(text: string, kind?: 'info'|'error') => void} options.notify Shows a toast (plain text).
 * @param {() => string[]} options.inputs The frame's declared inputs.
 * @param {() => object|null} options.object The record the page shows.
 * @param {() => object|null} options.schema That record's schema.
 * @param {(record: object) => Promise<unknown>} options.saveObject Writes the record under the person's session.
 * @param {string} options.refusedText The sentence for a refused write.
 * @param {() => number} [options.now] The clock, for the notice rate.
 * @return {(message: object) => Promise<string>} Handles a request; resolves to what happened.
 * @spec openspec/changes/sandboxed-code-frame/specs/code-frame/spec.md#requirement-the-frame-asks-the-page-decides
 */
export function createCodeFrameRequestHandler(options) {
	const now = options.now || (() => Date.now())
	let lastNotice = -Infinity
	let writing = false

	const navigate = (message) => {
		const manifest = options.manifest() || {}
		const page = (Array.isArray(manifest.pages) ? manifest.pages : []).find((p) => p && p.id === message.page)
		if (!page || typeof message.page !== 'string') {
			return 'dropped'
		}
		const allowed = routeParams(page.route)
		const given = message.params && typeof message.params === 'object' && !Array.isArray(message.params) ? message.params : {}
		const params = {}
		for (const [key, value] of Object.entries(given)) {
			if (!allowed.includes(key) || typeof value !== 'string') {
				return 'dropped'
			}
			params[key] = value
		}
		options.navigate({ name: page.id, params })
		return 'navigated'
	}

	const notice = (message) => {
		if (typeof message.text !== 'string' || message.text.trim() === '') {
			return 'dropped'
		}
		const at = now()
		if (at - lastNotice < CODE_FRAME_NOTICE_INTERVAL_MS) {
			return 'dropped'
		}
		lastNotice = at
		options.notify(message.text.slice(0, CODE_FRAME_NOTICE_MAX), 'info')
		return 'noticed'
	}

	const setField = async (message) => {
		const inputs = options.inputs() || []
		const object = options.object()
		const schema = options.schema()
		const properties = schema && schema.properties ? schema.properties : {}
		const field = message.field
		if (!inputs.includes('object') || !object || typeof field !== 'string' || writing) {
			return 'dropped'
		}
		const property = Object.hasOwn(properties, field) ? properties[field] : null
		if (!property || property.readOnly === true || !matchesType(message.value, property)) {
			return 'dropped'
		}
		writing = true
		try {
			// The record is the page's, never one the message names.
			await options.saveObject({ ...object, [field]: message.value })
			return 'saved'
		} catch {
			options.notify(options.refusedText, 'error')
			return 'refused'
		} finally {
			writing = false
		}
	}

	return async (message) => {
		switch (message && message.type) {
			case 'navigate': return navigate(message)
			case 'notice': return notice(message)
			case 'setField': return setField(message)
			default: return 'dropped'
		}
	}
}
