/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * useSessionSourcePick: the register and schema a reader picked earlier in
 * this browser session, so the next picker page starts from it.
 *
 * `CnIndexSourcePage` reads it when its address names no register or schema
 * and writes every pick it sees. An app page that is not a
 * `CnIndexSourcePage` calls the same helper to share the pick. Session
 * storage that is unavailable or throws reads as "no pick" and a write is
 * dropped, so no page fails for lack of it.
 *
 * @module composables/useSessionSourcePick
 */

/** The session storage key that holds the pick. */
export const SESSION_SOURCE_PICK_KEY = 'cn:source-pick'

/**
 * The pick made earlier in this session.
 *
 * @return {{register: string, schema: string}} Empty strings when nothing was picked or storage is unavailable.
 *
 * @spec openspec/changes/index-source-picker-session-pick/specs/index-source-page/spec.md#requirement-a-picker-page-starts-from-the-pick-made-earlier-in-the-session
 */
export function readSessionSourcePick() {
	const none = { register: '', schema: '' }
	try {
		const raw = window.sessionStorage.getItem(SESSION_SOURCE_PICK_KEY)
		const parsed = raw ? JSON.parse(raw) : null
		if (!parsed || typeof parsed !== 'object') {
			return none
		}
		const register = typeof parsed.register === 'string' ? parsed.register : ''
		return { register, schema: register && typeof parsed.schema === 'string' ? parsed.schema : '' }
	} catch {
		return none
	}
}

/**
 * Remember a pick for the rest of this session. A blank register forgets the pick.
 *
 * @param {{register?: string, schema?: string}} pick The register and schema slugs; a blank schema keeps the register alone.
 * @return {void}
 *
 * @spec openspec/changes/index-source-picker-session-pick/specs/index-source-page/spec.md#requirement-a-picker-page-starts-from-the-pick-made-earlier-in-the-session
 */
export function writeSessionSourcePick(pick) {
	const register = typeof pick?.register === 'string' ? pick.register : ''
	const schema = typeof pick?.schema === 'string' ? pick.schema : ''
	try {
		if (register === '') {
			window.sessionStorage.removeItem(SESSION_SOURCE_PICK_KEY)
			return
		}
		window.sessionStorage.setItem(SESSION_SOURCE_PICK_KEY, JSON.stringify({ register, schema }))
	} catch {
		// Storage unavailable or full: the pick is simply not remembered.
	}
}

/**
 * The session pick helpers as one object, for composition in a component.
 *
 * @return {{read: function(): {register: string, schema: string}, write: function({register?: string, schema?: string}): void}} `read()` and `write({ register, schema })`.
 *
 * @spec openspec/changes/index-source-picker-session-pick/specs/index-source-page/spec.md#requirement-a-picker-page-starts-from-the-pick-made-earlier-in-the-session
 */
export function useSessionSourcePick() {
	return { read: readSessionSourcePick, write: writeSessionSourcePick }
}
