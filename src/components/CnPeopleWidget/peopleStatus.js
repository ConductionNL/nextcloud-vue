/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The Nextcloud user status of everyone the reader can see, for the people
 * widget's presence: one read of the user_status app's list, kept for 60
 * seconds across widgets and remounts.
 *
 * @module components/CnPeopleWidget/peopleStatus
 */

const TTL_MS = 60 * 1000

let cached = null
let cachedAt = 0
let pending = null

/**
 * Every visible user status, by user id. A user without a status record is
 * absent; the user_status app reports an invisible user as offline.
 *
 * @param {boolean} [force] Read again even when the cache is fresh.
 * @return {Promise<Object<string, {status: string, message: string, icon: string}>>}
 */
export async function fetchUserStatuses(force = false) {
	if (!force && cached !== null && Date.now() - cachedAt < TTL_MS) {
		return cached
	}
	if (pending !== null) {
		return pending
	}
	pending = (async () => {
		const [{ default: axios }, { generateOcsUrl }] = await Promise.all([
			import('@nextcloud/axios'),
			import('@nextcloud/router'),
		])
		const res = await axios.get(generateOcsUrl('apps/user_status/api/v1/statuses'), {
			params: { limit: 1000 },
			headers: { 'OCS-APIRequest': 'true' },
		})
		const list = res?.data?.ocs?.data
		const byUser = {}
		for (const entry of Array.isArray(list) ? list : []) {
			if (entry && typeof entry.userId === 'string') {
				byUser[entry.userId] = {
					status: typeof entry.status === 'string' ? entry.status : 'offline',
					message: typeof entry.message === 'string' ? entry.message : '',
					icon: typeof entry.icon === 'string' ? entry.icon : '',
				}
			}
		}
		cached = byUser
		cachedAt = Date.now()
		return byUser
	})()
	try {
		return await pending
	} finally {
		pending = null
	}
}

/**
 * Forget the cached statuses (tests, and a forced refresh).
 */
export function clearUserStatuses() {
	cached = null
	cachedAt = 0
}
