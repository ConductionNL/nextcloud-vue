/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * rememberedNames: user and group display names this browser tab already
 * looked up, kept for a few minutes across page loads.
 *
 * A list page names the same assignees and teams on every load, and each
 * load asked core autocomplete for every one of them again after its rows
 * arrived: on dossiq's Cases page those name reads were the last wave of
 * requests before the page was complete. The tab's session storage keeps a
 * resolved name for {@link NAME_MEMORY_MS}, under the signed-in user, so a
 * reload within that time shows the names without asking.
 *
 * Names a lookup found are kept, and so is the answer of a lookup the server
 * did answer even when it names the id itself (a group whose display name is
 * its id, or a user the autocomplete does not know): asking again on every
 * load would only get the same answer. An id whose lookup failed is asked
 * for again on the next load. Storage that is missing, full or blocked makes
 * every function a no-op.
 *
 * @module utils/rememberedNames
 * @spec openspec/changes/display-names-remembered-per-tab/specs/data-display/spec.md#requirement-a-resolved-display-name-is-remembered-in-the-tab-for-five-minutes
 */

import { getCurrentUser } from '@nextcloud/auth'

/** How long a resolved name is remembered: five minutes. */
export const NAME_MEMORY_MS = 5 * 60 * 1000

/** At most this many names are kept; the oldest go first. */
const MAX_NAMES = 500

const KEY_PREFIX = 'cn-display-names:'

/** Lookup answers the server gave, as opposed to fallbacks after a failure. */
const answered = new WeakSet()

/**
 * Mark a lookup's option as the server's answer, so {@link rememberName}
 * keeps it even when its label is the id.
 *
 * @spec openspec/changes/answered-names-remembered/specs/data-display/spec.md#requirement-a-name-lookup-the-server-answered-is-remembered-even-when-it-names-the-id
 * @param {object} option The option the lookup resolves to.
 * @return {object} The same option.
 */
export function markAnswered(option) {
	if (option && typeof option === 'object') {
		answered.add(option)
	}
	return option
}

/**
 * Whether an option is a lookup answer marked with {@link markAnswered}.
 *
 * @spec openspec/changes/answered-names-remembered/specs/data-display/spec.md#requirement-a-name-lookup-the-server-answered-is-remembered-even-when-it-names-the-id
 * @param {unknown} option The option.
 * @return {boolean} True for a marked answer.
 */
export function isAnswered(option) {
	return Boolean(option) && typeof option === 'object' && answered.has(option)
}

/** The last stored value read and its parse. */
let lastRead = { key: null, raw: null, entries: {} }

/**
 * The session storage, or null when the browser does not give one.
 *
 * @return {Storage|null} The storage.
 */
function storage() {
	try {
		return typeof window !== 'undefined' && window.sessionStorage ? window.sessionStorage : null
	} catch {
		return null
	}
}

/**
 * The storage key for the signed-in user, or null when nobody is signed in.
 *
 * @return {string|null} The key.
 */
function storageKey() {
	let user
	try {
		user = getCurrentUser()
	} catch {
		return null
	}
	return user && user.uid ? KEY_PREFIX + String(user.uid) : null
}

/**
 * The remembered entries, by `<kind>:<id>`, each `[label, expiresAt]`.
 *
 * @param {Storage} store The storage.
 * @param {string} key The storage key.
 * @return {Record<string, [string, number]>} The entries.
 */
function readEntries(store, key) {
	let raw
	try {
		raw = store.getItem(key) || '{}'
	} catch {
		return {}
	}
	// A list page reads a name per cell per render: parse a stored value once.
	if (lastRead.key === key && lastRead.raw === raw) {
		return lastRead.entries
	}
	let entries
	try {
		const parsed = JSON.parse(raw)
		entries = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
	} catch {
		entries = {}
	}
	lastRead = { key, raw, entries }
	return entries
}

/**
 * The remembered display name of a user or group, or null when this tab has
 * not resolved it in the last five minutes.
 *
 * @spec openspec/changes/display-names-remembered-per-tab/specs/data-display/spec.md#requirement-a-resolved-display-name-is-remembered-in-the-tab-for-five-minutes
 * @param {'user'|'group'} kind What the id names.
 * @param {string} id The user or group id.
 * @return {string|null} The name, or null.
 */
export function recallName(kind, id) {
	const store = storage()
	const key = storageKey()
	if (!store || !key || id === undefined || id === null || id === '') {
		return null
	}
	const entry = readEntries(store, key)[`${kind}:${id}`]
	if (!Array.isArray(entry) || typeof entry[0] !== 'string' || entry[0] === '' || typeof entry[1] !== 'number') {
		return null
	}
	return entry[1] > Date.now() ? entry[0] : null
}

/**
 * Remember a display name a lookup found. A label equal to the id (the
 * fallback after a failed lookup) is kept only when the server answered it.
 *
 * @spec openspec/changes/display-names-remembered-per-tab/specs/data-display/spec.md#requirement-a-resolved-display-name-is-remembered-in-the-tab-for-five-minutes
 * @spec openspec/changes/answered-names-remembered/specs/data-display/spec.md#requirement-a-name-lookup-the-server-answered-is-remembered-even-when-it-names-the-id
 * @param {'user'|'group'} kind What the id names.
 * @param {string} id The user or group id.
 * @param {string} label The display name.
 * @param {boolean} [serverAnswered] Whether the server gave this label (see {@link markAnswered}).
 * @return {void}
 */
export function rememberName(kind, id, label, serverAnswered = false) {
	const store = storage()
	const key = storageKey()
	if (!store || !key || id === undefined || id === null || id === '') {
		return
	}
	if (typeof label !== 'string' || label === '' || (label === String(id) && !serverAnswered)) {
		return
	}
	const now = Date.now()
	const entries = readEntries(store, key)
	const current = entries[`${kind}:${id}`]
	if (Array.isArray(current) && current[0] === label && typeof current[1] === 'number' && current[1] - now > NAME_MEMORY_MS / 2) {
		return
	}
	const kept = Object.entries(entries)
		.filter(([, entry]) => Array.isArray(entry) && typeof entry[1] === 'number' && entry[1] > now)
		.filter(([name]) => name !== `${kind}:${id}`)
	kept.push([`${kind}:${id}`, [label, now + NAME_MEMORY_MS]])
	const latest = kept
		.sort((a, b) => a[1][1] - b[1][1])
		.slice(-MAX_NAMES)
	try {
		store.setItem(key, JSON.stringify(Object.fromEntries(latest)))
	} catch {
		// Storage full or blocked: the name is simply not remembered.
	}
}

/**
 * Forget every remembered name of the signed-in user (tests, or after a
 * rename).
 *
 * @spec openspec/changes/display-names-remembered-per-tab/specs/data-display/spec.md#requirement-a-resolved-display-name-is-remembered-in-the-tab-for-five-minutes
 * @return {void}
 */
export function forgetRememberedNames() {
	const store = storage()
	const key = storageKey()
	if (!store || !key) {
		return
	}
	try {
		store.removeItem(key)
	} catch {
		// Nothing to forget.
	}
}
