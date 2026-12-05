/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 */

import { loadState } from '@nextcloud/initial-state'
import { generateOcsUrl } from '@nextcloud/router'

/**
 * The apps in Nextcloud's navigation and their display names, read once per
 * page load from the OCS navigation endpoint with the reader's session. An
 * app outside the navigation, or a failed read, has no entry.
 *
 * @module utils/nextcloudApps
 */

let pending = null
let pendingCounts = null

/**
 * The navigation the page already carries: on a signed-in page Nextcloud puts
 * the same list the OCS endpoint answers in the initial state `core/apps`.
 * Null on a public or guest page (there it holds only the current app) or
 * when the page has none.
 *
 * @spec openspec/changes/navigation-apps-from-the-page/specs/lpvandaag-start-page/spec.md
 * @return {object[]|null} The entries, or null.
 */
export function pageNavigationEntries() {
	if (typeof document === 'undefined' || !document.body || document.body.id !== 'body-user') {
		return null
	}
	let entries = null
	try {
		entries = loadState('core', 'apps', null)
	} catch {
		return null
	}
	const list = Array.isArray(entries) ? entries : (entries && typeof entries === 'object' ? Object.values(entries) : [])
	return list.length > 0 ? list : null
}

/**
 * The entries of Nextcloud's navigation, read once per page load: from the
 * page when it carries them, else from the OCS endpoint.
 *
 * @spec openspec/changes/navigation-apps-from-the-page/specs/lpvandaag-start-page/spec.md
 * @param {object} axios The axios instance.
 * @return {Promise<object[]>} The raw entries; empty when the read fails.
 */
function navigationEntries(axios) {
	if (!pending) {
		const carried = pageNavigationEntries()
		if (carried) {
			pending = Promise.resolve(carried)
			return pending
		}
		pending = axios.get(generateOcsUrl('core/navigation/apps'), { params: { format: 'json' }, headers: { 'OCS-APIRequest': 'true' } })
			.then((res) => {
				const entries = (res && res.data && res.data.ocs && res.data.ocs.data) || []
				return Array.isArray(entries) ? entries : Object.values(entries)
			})
			.catch(() => [])
	}
	return pending
}

/**
 * The app display names by app id.
 *
 * @param {object} axios The axios instance.
 * @return {Promise<Record<string, string>>} The names; empty when the read fails.
 */
export function appDisplayNames(axios) {
	return navigationEntries(axios).then((entries) => {
		const names = {}
		for (const entry of entries) {
			const id = entry && (entry.app || entry.id)
			if (id && typeof entry.name === 'string' && entry.name !== '') {
				names[String(id)] = entry.name
			}
		}
		return names
	})
}

/**
 * The apps in Nextcloud's navigation, in its order: `{ id, label, href,
 * icon }` for every entry that has a name and a link. `icon` is the app's
 * navigation icon URL ('' when it has none).
 *
 * @param {object} axios The axios instance.
 * @return {Promise<Array<{id: string, label: string, href: string, icon: string}>>} The apps; empty when the read fails.
 */
export function navigationApps(axios) {
	return navigationEntries(axios).then((entries) => entries
		.filter((entry) => entry && (entry.app || entry.id) && typeof entry.name === 'string' && entry.name !== '' && typeof entry.href === 'string' && entry.href !== '')
		.map((entry) => ({
			id: String(entry.app || entry.id),
			label: entry.name,
			href: entry.href,
			icon: typeof entry.icon === 'string' ? entry.icon : '',
		})))
}

/**
 * Forget the names read, so the next call reads them again.
 *
 * @return {void}
 */
export function clearAppDisplayNames() {
	pending = null
	pendingCounts = null
}

/**
 * The reader's notifications counted per app, read once per page load from
 * the Notifications app. Without that app, or on a failed read, every count
 * is absent.
 *
 * @param {object} axios The axios instance.
 * @return {Promise<Record<string, number>>} The counts by app id.
 */
export function notificationCountsByApp(axios) {
	if (!pendingCounts) {
		pendingCounts = axios.get(generateOcsUrl('apps/notifications/api/v2/notifications'), { params: { format: 'json' }, headers: { 'OCS-APIRequest': 'true' } })
			.then((res) => {
				const entries = (res && res.data && res.data.ocs && res.data.ocs.data) || []
				const counts = {}
				for (const entry of Array.isArray(entries) ? entries : []) {
					const app = entry && entry.app ? String(entry.app) : ''
					if (app !== '') {
						counts[app] = (counts[app] || 0) + 1
					}
				}
				return counts
			})
			.catch(() => ({}))
	}
	return pendingCounts
}
