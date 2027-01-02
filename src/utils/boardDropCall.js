/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A board drop that calls an endpoint instead of writing the object.
 *
 * A board view may declare `onDrop: { type: 'api-call', url, method?, payload? }`.
 * A drop (or a Move menu pick) then sends that call, and the card moves only
 * when the server agrees. A refused call throws the server's own message, so
 * `runBoardDrop` puts the card back and shows why.
 *
 * Tokens, in `url` and anywhere in `payload`:
 * - `@row.<path>`: a field of the dropped card (`@row.id`, `@row.@self.id`);
 * - `@column`: the value the target column stands for (the column key when
 *   the column has no separate value);
 * - `@columnKey`: the target column's key.
 *
 * A token that is the whole string keeps its type; a token inside a longer
 * string is written as text, URL-encoded in the `url`. A call whose `url`
 * or `payload` names a token that resolves to nothing is not sent.
 *
 * @module utils/boardDropCall
 */

import { translate as t } from '@nextcloud/l10n'
import { prefixUrl } from './headers.js'
import { readPath } from './readPath.js'

const TOKEN = /@row\.([A-Za-z0-9_@.-]+)|@columnKey\b|@column\b/g

/**
 * Whether a view's `onDrop` declares an endpoint call.
 *
 * @param {unknown} onDrop The view's `onDrop`.
 * @return {boolean} True for `{ type: 'api-call', url: '<non-empty>' }`.
 */
export function isBoardDropCall(onDrop) {
	return Boolean(onDrop) && typeof onDrop === 'object' && onDrop.type === 'api-call'
		&& typeof onDrop.url === 'string' && onDrop.url !== ''
}

/**
 * The value one token stands for.
 *
 * @param {string} match The whole token.
 * @param {string|undefined} path The `@row.` path, when the token is one.
 * @param {{card: object, toKey: string, value: unknown}} move The drop.
 * @return {unknown} The value, undefined when it resolves to nothing.
 */
function tokenValue(match, path, move) {
	if (path !== undefined) {
		return readPath(move.card || {}, path)
	}
	if (match === '@columnKey') {
		return move.toKey
	}
	return move.value === undefined || move.value === null ? move.toKey : move.value
}

/**
 * Resolve the tokens in one string.
 *
 * @param {string} text The raw string.
 * @param {object} move The drop (see tokenValue).
 * @param {boolean} encode Whether embedded values are URL-encoded.
 * @return {{value: unknown, missing: boolean}} The resolved value, and whether a token resolved to nothing.
 */
function resolveString(text, move, encode) {
	let missing = false
	const whole = text.match(/^(?:@row\.([A-Za-z0-9_@.-]+)|@columnKey|@column)$/)
	if (whole && !encode) {
		const value = tokenValue(whole[0], whole[1], move)
		return { value: value === undefined ? null : value, missing: value === undefined || value === null }
	}
	const value = text.replace(TOKEN, (match, path) => {
		const found = tokenValue(match, path, move)
		if (found === undefined || found === null || found === '' || typeof found === 'object') {
			missing = true
			return ''
		}
		return encode ? encodeURIComponent(String(found)) : String(found)
	})
	return { value, missing }
}

/**
 * Resolve the tokens anywhere in a payload.
 *
 * @param {unknown} payload The declared payload.
 * @param {object} move The drop (see tokenValue).
 * @param {{missing: boolean}} [state] Set to missing when a token resolves to nothing.
 * @return {unknown} A resolved copy.
 */
function resolvePayload(payload, move, state = { missing: false }) {
	if (typeof payload === 'string') {
		const resolved = resolveString(payload, move, false)
		state.missing = state.missing || resolved.missing
		return resolved.value
	}
	if (Array.isArray(payload)) {
		return payload.map((item) => resolvePayload(item, move, state))
	}
	if (payload && typeof payload === 'object') {
		return Object.fromEntries(Object.entries(payload).map(([key, item]) => [key, resolvePayload(item, move, state)]))
	}
	return payload
}

/**
 * The request a drop sends, or null when its address cannot be built.
 *
 * @param {object} onDrop The view's `onDrop` (`url`, `method?`, `payload?`).
 * @param {{card: object, toKey: string, value?: unknown, values?: object}} move The drop; `values` are a drop form's answers, added to the body.
 * @return {{method: string, url: string, body: object}|null} The request.
 * @spec openspec/specs/board-view/spec.md#requirement-a-drop-can-call-an-endpoint
 */
export function resolveBoardDropCall(onDrop, move) {
	if (!isBoardDropCall(onDrop)) {
		return null
	}
	const url = resolveString(onDrop.url, move, true)
	if (url.missing || url.value === '') {
		return null
	}
	const state = { missing: false }
	const declared = onDrop.payload && typeof onDrop.payload === 'object' && !Array.isArray(onDrop.payload)
		? resolvePayload(onDrop.payload, move, state)
		: {}
	if (state.missing) {
		return null
	}
	const values = move.values && typeof move.values === 'object' ? move.values : {}
	const verb = String(onDrop.method || 'POST').toUpperCase()
	const method = ['POST', 'PUT', 'PATCH'].includes(verb) ? verb : 'POST'
	return { method, url: url.value, body: { ...declared, ...values } }
}

/**
 * Send a drop's call. Resolves with the server's answer; a refused call
 * throws the server's own message, so the board puts the card back.
 *
 * @param {object} onDrop The view's `onDrop`.
 * @param {object} move The drop (see resolveBoardDropCall).
 * @param {object} [http] The HTTP client, `@nextcloud/axios` by default.
 * @return {Promise<object>} What the server answered.
 * @spec openspec/specs/board-view/spec.md#requirement-a-drop-can-call-an-endpoint
 */
export async function runBoardDropCall(onDrop, move, http = null) {
	const request = resolveBoardDropCall(onDrop, move)
	if (request === null) {
		throw new Error(t('nextcloud-vue', 'This card cannot move to that column.'))
	}
	const client = http || (await import('@nextcloud/axios')).default
	const target = /^https?:\/\//i.test(request.url) ? request.url : prefixUrl(request.url)
	try {
		const response = await client[request.method.toLowerCase()](target, request.body)
		const data = response && response.data
		return data && typeof data === 'object' ? data : {}
	} catch (error) {
		const answer = error && error.response && error.response.data
		const message = answer && typeof answer === 'object' ? (answer.error || answer.message) : ''
		throw new Error(typeof message === 'string' && message !== '' ? message : t('nextcloud-vue', 'This card could not be moved.'), { cause: error })
	}
}
