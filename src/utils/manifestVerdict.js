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
 * the delta, a substituted value or the validator means a fresh check.
 *
 * A failure is remembered the same way, with its error list: validation is a
 * pure function of the manifest and the library build, so the same
 * fingerprint fails the same way again. An app whose manifest uses a field the
 * installed library's schema does not know yet (dossiq on 5 Dec 2026: the
 * year filter's `ahead`) otherwise loaded the 1.6 MB validator chunk and ran
 * ~55 ms of validation on every page load to reach the same verdict.
 *
 * @module utils/manifestVerdict
 */

import { BOARD_LOOK_BUILT } from './boardLookSheet.js'

const PREFIX = 'cn-manifest-valid:'
const FAIL_PREFIX = 'cn-manifest-invalid:'

/** At most this many error lines are kept with a remembered failure. */
const MAX_KEPT_ERRORS = 50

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
 * Whether a verdict, pass or failure, is remembered for this app at all
 * (whatever manifest): the same manifest is then likely again, so the
 * validator chunk need not load before the fingerprint is known.
 *
 * @param {string} appId The app id.
 * @return {boolean} True when one is.
 * @spec openspec/changes/manifest-failure-verdict-remembered/specs/app-manifest/spec.md
 */
export function hasRememberedVerdict(appId) {
	if (hasRememberedPass(appId)) {
		return true
	}
	const store = storage()
	try {
		return !!(store && store.getItem(FAIL_PREFIX + appId))
	} catch {
		return false
	}
}

/**
 * The errors of a remembered failure of the manifest with this fingerprint.
 *
 * @param {string} appId The app id.
 * @param {string|null} fingerprint From {@link manifestFingerprint}.
 * @return {Array<string>|null} The error lines, or null when no failure of this manifest is remembered.
 * @spec openspec/changes/manifest-failure-verdict-remembered/specs/app-manifest/spec.md
 */
export function failedBefore(appId, fingerprint) {
	const store = storage()
	if (!store || !fingerprint) {
		return null
	}
	try {
		const kept = JSON.parse(store.getItem(FAIL_PREFIX + appId) || 'null')
		if (kept && kept.fingerprint === fingerprint && Array.isArray(kept.errors) && kept.errors.length > 0) {
			return kept.errors.map(String)
		}
	} catch {
		// Unreadable entry: validate again.
	}
	return null
}

/**
 * Remember that the manifest with this fingerprint failed validation, with
 * its error lines (at most {@link MAX_KEPT_ERRORS}). Drops a remembered pass.
 *
 * @param {string} appId The app id.
 * @param {string|null} fingerprint From {@link manifestFingerprint}.
 * @param {Array<string>} errors The validator's error lines.
 * @return {void}
 * @spec openspec/changes/manifest-failure-verdict-remembered/specs/app-manifest/spec.md
 */
export function rememberFailure(appId, fingerprint, errors) {
	forgetPass(appId)
	const store = storage()
	if (!store || !fingerprint || !Array.isArray(errors) || errors.length === 0) {
		return
	}
	try {
		store.setItem(FAIL_PREFIX + appId, JSON.stringify({
			fingerprint,
			errors: errors.slice(0, MAX_KEPT_ERRORS).map(String),
		}))
	} catch {
		// Storage full or blocked: the next load validates again.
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
 * Remember that the manifest with this fingerprint passed validation. Drops a
 * remembered failure.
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
		store.removeItem(FAIL_PREFIX + appId)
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

/**
 * Forget the remembered failure of an app (in tests).
 *
 * @param {string} appId The app id.
 * @return {void}
 */
export function forgetFailure(appId) {
	const store = storage()
	try {
		if (store) {
			store.removeItem(FAIL_PREFIX + appId)
		}
	} catch {
		// Nothing to forget.
	}
}
