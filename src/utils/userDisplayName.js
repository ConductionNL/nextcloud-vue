/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * userDisplayName: a user id's display name for synchronous text (a template
 * token), looked up once through `resolveNextcloudUser` and kept in a
 * reactive cache, so a computed that read it renders again when the name
 * arrives. A name the tab resolved in the last minutes is read at once.
 *
 * @module utils/userDisplayName
 * @spec openspec/changes/screens-header-meta-tokens/specs/detail-page-board-look/spec.md#requirement-the-header-meta-line-formats-users-long-dates-and-enum-labels
 */

import { reactive } from 'vue'
import { forgetRememberedNames, recallName } from './rememberedNames.js'
import { primeNextcloudUser, resolveNextcloudUser } from './userAutocomplete.js'

const names = reactive({})

/**
 * The display name of a user id: the cached name, or '' while it is being
 * looked up (the first call starts the lookup). A user that cannot be
 * resolved reads as its id.
 *
 * @param {unknown} uid The user id.
 * @return {string} The display name, or '' while loading.
 * @spec openspec/changes/screens-header-meta-tokens/specs/detail-page-board-look/spec.md#requirement-the-header-meta-line-formats-users-long-dates-and-enum-labels
 */
export function userDisplayName(uid) {
	if (uid === null || uid === undefined || uid === '' || typeof uid === 'object') {
		return ''
	}
	const id = String(uid)
	if (typeof names[id] === 'string') {
		return names[id]
	}
	const remembered = names[id] === undefined ? recallName('user', id) : null
	if (remembered) {
		names[id] = remembered
		return remembered
	}
	if (names[id] === undefined) {
		names[id] = null
		resolveNextcloudUser(id)
			.then((option) => { names[id] = option && option.label ? String(option.label) : id })
			.catch(() => { names[id] = id })
	}
	return ''
}

/**
 * Start looking a user id's display name up now, in the calling task, so the
 * request runs beside the render that will show it; a later
 * {@link userDisplayName} reads the same cache entry. Does nothing for an id
 * already known or being looked up.
 *
 * @param {unknown} uid The user id.
 * @return {void}
 * @spec openspec/changes/screens-header-meta-tokens/specs/detail-page-board-look/spec.md#requirement-the-header-meta-line-formats-users-long-dates-and-enum-labels
 */
export function primeUserDisplayName(uid) {
	if (uid === null || uid === undefined || uid === '' || typeof uid === 'object') {
		return
	}
	const id = String(uid)
	if (names[id] !== undefined) {
		return
	}
	const remembered = recallName('user', id)
	if (remembered) {
		names[id] = remembered
		return
	}
	names[id] = null
	primeNextcloudUser(id)
		.then((option) => { names[id] = option && option.label ? String(option.label) : id })
		.catch(() => { names[id] = id })
}

/**
 * Forget every cached name (tests).
 *
 * @return {void}
 */
export function clearUserDisplayNames() {
	forgetRememberedNames()
	for (const key of Object.keys(names)) {
		delete names[key]
	}
}
