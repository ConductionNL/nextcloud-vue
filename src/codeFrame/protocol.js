/**
 * @copyright Copyright (c) 2026 Conduction B.V. <info@conduction.nl>
 * @license EUPL-1.2
 *
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 */

/**
 * The message protocol between a page and the sandboxed frames that run
 * maker code (sandboxed-code-frame, design D6).
 *
 * Every sandboxed frame has the same origin string, `"null"`, so the origin
 * alone cannot tell two frames apart: the page checks the message's source
 * window first, then the origin, then the data. A message that fails any
 * check is dropped. A message from any origin other than `"null"` means the
 * frame is not sandboxed as expected, and the caller removes the frame.
 *
 * @spec openspec/changes/sandboxed-code-frame/specs/code-frame/spec.md#requirement-the-page-checks-every-message-from-a-frame
 */

/** The protocol version the page announces in `connect`. */
export const CODE_FRAME_PROTOCOL = 1

/** The largest message a frame may send, measured as JSON in bytes. */
export const CODE_FRAME_MAX_MESSAGE_BYTES = 64 * 1024

/**
 * The message types a frame may send to the page, per frame kind: a code
 * frame asks (`navigate`, `notice`, `setField`), the evaluator answers
 * (`values`).
 *
 * @type {Readonly<Record<'code'|'evaluator', ReadonlyArray<string>>>}
 */
export const CODE_FRAME_REQUEST_TYPES = Object.freeze({
	code: Object.freeze(['navigate', 'notice', 'setField']),
	evaluator: Object.freeze(['values']),
})

/**
 * A fresh, unguessable channel id for one mount.
 *
 * @return {string} 32 hexadecimal characters.
 */
export function createCodeFrameChannel() {
	const bytes = new Uint8Array(16)
	globalThis.crypto.getRandomValues(bytes)
	return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

/**
 * Whether a value is a plain object (not an array, not a class instance).
 *
 * @param {unknown} value The value.
 * @return {boolean} True for `{}`-shaped data.
 */
function isPlainObject(value) {
	if (value === null || typeof value !== 'object' || Array.isArray(value)) {
		return false
	}
	const proto = Object.getPrototypeOf(value)
	return proto === null || Object.getPrototypeOf(proto) === null
}

/**
 * The size of a value as JSON, in bytes; Infinity when it is not JSON.
 *
 * @param {unknown} value The value.
 * @return {number} The byte length.
 */
function jsonBytes(value) {
	let json
	try {
		json = JSON.stringify(value)
	} catch {
		return Infinity
	}
	if (typeof json !== 'string') {
		return Infinity
	}
	return utf8Length(json)
}

/**
 * The UTF-8 byte length of a string, without relying on TextEncoder.
 *
 * @param {string} text The text.
 * @return {number} The byte length.
 */
function utf8Length(text) {
	let bytes = 0
	for (const char of text) {
		const code = char.codePointAt(0)
		bytes += code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4
	}
	return bytes
}

/**
 * Check one `message` event against the frame it should come from.
 *
 * The checks run in order and the first failure decides:
 * `source` (not this frame's own window), `origin` (not `"null"`; the caller
 * removes the frame), `shape` (not a plain object), `size` (over 64 KB as
 * JSON), `channel` (not this mount's id), `type` (not allowed for this kind).
 *
 * @param {MessageEvent|{source: unknown, origin: string, data: unknown}} event The message event.
 * @param {object} expected What this mount expects.
 * @param {Window|null} expected.frameWindow The frame's own `contentWindow`.
 * @param {string} expected.channel This mount's channel id.
 * @param {'code'|'evaluator'} [expected.kind] The frame kind; default `code`.
 * @return {{ok: true, message: object}|{ok: false, reason: string, removeFrame: boolean}} The verdict.
 * @spec openspec/changes/sandboxed-code-frame/specs/code-frame/spec.md#requirement-the-page-checks-every-message-from-a-frame
 */
export function checkCodeFrameMessage(event, expected) {
	const refuse = (reason, removeFrame = false) => ({ ok: false, reason, removeFrame })
	const { frameWindow, channel, kind = 'code' } = expected || {}
	if (!event || !frameWindow || event.source !== frameWindow) {
		return refuse('source')
	}
	if (event.origin !== 'null') {
		return refuse('origin', true)
	}
	const data = event.data
	if (!isPlainObject(data)) {
		return refuse('shape')
	}
	if (jsonBytes(data) > CODE_FRAME_MAX_MESSAGE_BYTES) {
		return refuse('size')
	}
	if (typeof channel !== 'string' || channel === '' || data.channel !== channel) {
		return refuse('channel')
	}
	const allowed = CODE_FRAME_REQUEST_TYPES[kind] || []
	if (typeof data.type !== 'string' || !allowed.includes(data.type)) {
		return refuse('type')
	}
	return { ok: true, message: data }
}

/**
 * A JSON copy of a value: what the page may post into a frame. Functions,
 * class instances and anything else that is not JSON do not survive.
 *
 * @param {unknown} value The value.
 * @return {unknown} The copy, or null when the value is not JSON.
 */
function jsonCopy(value) {
	try {
		const json = JSON.stringify(value)
		return json === undefined ? null : JSON.parse(json)
	} catch {
		return null
	}
}

/**
 * The `connect` message the page posts after the frame's first `load`.
 *
 * @param {string} channel This mount's channel id.
 * @param {object} [theme] The theme values the frame may use (design D8).
 * @return {{type: 'connect', channel: string, protocol: number, theme: object}} The message.
 * @spec openspec/changes/sandboxed-code-frame/specs/code-frame/spec.md#requirement-the-page-checks-every-message-from-a-frame
 */
export function codeFrameConnectMessage(channel, theme = {}) {
	return { type: 'connect', channel, protocol: CODE_FRAME_PROTOCOL, theme: jsonCopy(theme) || {} }
}

/**
 * The `inputs` message: only the inputs the manifest declares, as JSON
 * copies. Nothing else from the page goes in, so no request token or other
 * credential can reach the frame.
 *
 * @param {string} channel This mount's channel id.
 * @param {string[]} declared The input names the manifest declares.
 * @param {object} available The values the page has, by input name.
 * @return {{type: 'inputs', channel: string, data: object}} The message.
 * @spec openspec/changes/sandboxed-code-frame/specs/code-frame/spec.md#requirement-the-page-checks-every-message-from-a-frame
 */
export function codeFrameInputsMessage(channel, declared, available) {
	const data = {}
	for (const name of Array.isArray(declared) ? declared : []) {
		if (typeof name === 'string' && available && Object.hasOwn(available, name)) {
			data[name] = jsonCopy(available[name])
		}
	}
	return { type: 'inputs', channel, data }
}
