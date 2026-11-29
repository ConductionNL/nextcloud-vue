/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * manifestVerdict: remember, per app, that a resolved manifest passed schema
 * validation, so the next page load showing the same manifest need not
 * validate (or even load the validator) again.
 *
 * Validating a large manifest costs ~50 ms of main thread on every page load
 * of an app that serves a manifest delta (dossiq: a 720 KB manifest and a
 * 600-byte delta). The verdict is keyed by a fingerprint of the whole
 * resolved manifest and of the library build, so any change to the manifest,
 * the delta, a substituted value or the validator means a fresh check. Only
 * a pass is remembered; a failure is checked again every time.
 *
 * @module utils/manifestVerdict
 */

import { BOARD_LOOK_BUILT } from './boardLookSheet.js'

const PREFIX = 'cn-manifest-valid:'

/**
 * localStorage, or null where it cannot be used.
 *
 * @return {Storage|null} The storage.
 */
function storage() {
	try {
		return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null
	} catch {
		return null
	}
}

/**
 * A fingerprint of a manifest and of the library build that validates it:
 * the build stamp, the JSON length and a 53-bit hash of the JSON.
 *
 * @param {object} manifest The resolved manifest.
 * @return {string|null} The fingerprint, or null when the manifest cannot be serialised.
 */
export function manifestFingerprint(manifest) {
	let json
	try {
		json = JSON.stringify(manifest)
	} catch {
		return null
	}
	if (typeof json !== 'string') {
		return null
	}
	// cyrb53 (public domain).
	let h1 = 0xdeadbeef
	let h2 = 0x41c6ce57
	for (let i = 0; i < json.length; i++) {
		const ch = json.charCodeAt(i)
		h1 = Math.imul(h1 ^ ch, 2654435761)
		h2 = Math.imul(h2 ^ ch, 1597334677)
	}
	h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
	h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
	const hash = (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36)
	return `${BOARD_LOOK_BUILT || 'src'}:${json.length}:${hash}`
}

/**
 * Whether a pass is remembered for this app at all (whatever manifest).
 *
 * @param {string} appId The app id.
 * @return {boolean} True when one is.
 */
export function hasRememberedPass(appId) {
	const store = storage()
	try {
		return !!(store && store.getItem(PREFIX + appId))
	} catch {
		return false
	}
}

/**
 * Whether the manifest with this fingerprint passed validation before.
 *
 * @param {string} appId The app id.
 * @param {string|null} fingerprint From {@link manifestFingerprint}.
 * @return {boolean} True when it did.
 */
export function passedBefore(appId, fingerprint) {
	const store = storage()
	if (!store || !fingerprint) {
		return false
	}
	try {
		return store.getItem(PREFIX + appId) === fingerprint
	} catch {
		return false
	}
}

/**
 * Remember that the manifest with this fingerprint passed validation.
 *
 * @param {string} appId The app id.
 * @param {string|null} fingerprint From {@link manifestFingerprint}.
 * @return {void}
 */
export function rememberPass(appId, fingerprint) {
	const store = storage()
	if (!store || !fingerprint) {
		return
	}
	try {
		store.setItem(PREFIX + appId, fingerprint)
	} catch {
		// Storage full or blocked: the next load validates again.
	}
}

/**
 * Forget the remembered pass of an app (after a failure, or in tests).
 *
 * @param {string} appId The app id.
 * @return {void}
 */
export function forgetPass(appId) {
	const store = storage()
	try {
		if (store) {
			store.removeItem(PREFIX + appId)
		}
	} catch {
		// Nothing to forget.
	}
}
