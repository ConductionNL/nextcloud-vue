/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The synchronous, reactive read of the current user's group ids, without
 * the request that loads them.
 *
 * `resolveFilterTokens` (and through it `visibleWhen`) needs the groups for
 * `@myGroups`, and those utilities are used on public, signed-out pages too.
 * Importing `widgetVisibility.js` statically pulled `@nextcloud/axios` and
 * `@nextcloud/router` into every bundle that resolves a filter token: a public
 * site bundle broke its size budget, and node specs crashed because axios
 * reads the request token when it is imported. This module imports no
 * `@nextcloud/*` package. It loads `widgetVisibility.js` lazily, only the
 * first time a signed-in user's groups are actually peeked.
 *
 * @module utils/userGroupsPeek
 */

import { reactive } from 'vue'

/**
 * Reactive mirror of the group cache, keyed by user id. A computed that reads
 * a missing key tracks it, so it re-runs when the groups arrive.
 *
 * @type {{ byUser: Record<string, string[]> }}
 */
const _peek = reactive({ byUser: {} })

/** The group lookup per user id, shared by every peek and load (not reactive on purpose). */
const _requests = new Map()

/** The user ids whose group lookup failed, so a negated `readerGroups` can stay hidden. */
const _failed = new Set()

/**
 * Get the current Nextcloud user ID from OC.currentUser.
 *
 * @return {string|null} The current user ID, or null if not logged in
 */
export function getCurrentUserId() {
	return window.OC?.currentUser?.uid
		|| window.OC?.currentUser
		|| null
}

/**
 * Synchronous, reactive read of the current user's group ids, for code that
 * cannot await (the `@myGroups` filter token). Returns the ids once they are
 * loaded, `null` while the first request is in flight (and starts that
 * request on first use), and `[]` when nobody is signed in. Read inside a
 * computed, the computed re-runs when the groups arrive.
 *
 * @spec openspec/specs/schema-utilities/spec.md
 * @return {string[]|null} The group ids, or null while loading.
 */
export function peekCurrentUserGroups() {
	const userId = getCurrentUserId()
	if (!userId) {
		return []
	}
	const known = _peek.byUser[userId]
	if (Array.isArray(known)) {
		return known
	}
	loadCurrentUserGroups()
	return null
}

/**
 * The current user's group ids, for code that can await (`readerGroups` in an
 * async `visibleWhen`). Shares one request with {@link peekCurrentUserGroups}
 * and fills the peek when it settles. A failed lookup and a signed-out reader
 * both resolve `[]`; it never rejects.
 *
 * @spec openspec/specs/visible-when-reader-groups/spec.md#requirement-a-visiblewhen-condition-can-require-the-reader-to-be-in-a-group
 * @return {Promise<string[]>} The group ids.
 */
export function loadCurrentUserGroups() {
	const userId = getCurrentUserId()
	if (!userId) {
		return Promise.resolve([])
	}
	const known = _peek.byUser[userId]
	if (Array.isArray(known)) {
		return Promise.resolve(known)
	}
	if (!_requests.has(userId)) {
		_requests.set(userId, import('./widgetVisibility.js')
			.then((module) => module.getCurrentUserGroups().then((groups) => {
				if (typeof module.groupsLookupFailed === 'function' && module.groupsLookupFailed(userId)) {
					_failed.add(userId)
				}
				return groups
			}))
			.then((groups) => (Array.isArray(groups) ? [...groups] : []))
			.catch(() => {
				_failed.add(userId)
				return []
			})
			.then((groups) => {
				_peek.byUser[userId] = groups
				return groups
			}))
	}
	return _requests.get(userId)
}

/**
 * Whether the current user's group lookup failed. A failed lookup reads as no
 * groups, which is right for `readerGroups` and wrong for a negation of it.
 *
 * @spec openspec/changes/visible-when-not/specs/visible-when-reader-groups/spec.md#requirement-a-visiblewhen-condition-can-be-negated
 * @return {boolean} True when the lookup failed.
 */
export function currentUserGroupsFailed() {
	const userId = getCurrentUserId()
	return Boolean(userId) && _failed.has(userId)
}

/**
 * Forget every peeked group list. `resetVisibilityCache()` calls this.
 *
 * @spec exclude test helper behind resetVisibilityCache, no behaviour of its own
 */
export function resetGroupsPeek() {
	_requests.clear()
	_failed.clear()
	for (const key of Object.keys(_peek.byUser)) {
		delete _peek.byUser[key]
	}
}
