/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The Nextcloud user status of everyone the reader can see, for the people
 * widget's presence: the user_status app's list, read in pages of at most
 * 500 (Nextcloud's maximum), kept for 60 seconds across widgets and remounts.
 *
 * @module components/CnPeopleWidget/peopleStatus
 */

const TTL_MS = 60 * 1000

/**
 * The page size of the user_status list read. Nextcloud's StatusesController
 * refuses a `limit` above 500 with a 500 error (ParameterOutOfRangeException,
 * Nextcloud 34), which left everyone offline; so the list is read in pages of
 * 500 until a short page.
 */
export const LIST_PAGE_SIZE = 500

/**
 * The most pages {@link fetchUserStatuses} reads (10,000 statuses).
 */
export const MAX_LIST_PAGES = 20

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
		const byUser = {}
		for (let page = 0; page < MAX_LIST_PAGES; page++) {
			const res = await axios.get(generateOcsUrl('apps/user_status/api/v1/statuses'), {
				params: { limit: LIST_PAGE_SIZE, offset: page * LIST_PAGE_SIZE },
				headers: { 'OCS-APIRequest': 'true' },
			})
			const list = res?.data?.ocs?.data
			const entries = Array.isArray(list) ? list : []
			for (const entry of entries) {
				if (entry && typeof entry.userId === 'string') {
					byUser[entry.userId] = {
						status: typeof entry.status === 'string' ? entry.status : 'offline',
						message: typeof entry.message === 'string' ? entry.message : '',
						icon: typeof entry.icon === 'string' ? entry.icon : '',
					}
				}
			}
			if (entries.length < LIST_PAGE_SIZE) {
				break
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
 * The most people {@link fetchUserStatusesOf} reads one by one.
 */
export const MAX_SINGLE_READS = 100

const single = new Map()

/**
 * One user's status by user id, read one by one: the fallback for a reader to
 * whom the user_status list answers nothing. Nextcloud returns an empty list
 * whenever user enumeration is off or limited to the reader's groups or
 * phone book, but still answers a status per user id. A user without a status
 * (404) or whose read fails is absent. At most {@link MAX_SINGLE_READS}
 * people; each answer is kept for 60 seconds.
 *
 * @param {string[]} uids The user ids.
 * @param {boolean} [force] Read again even when the cache is fresh.
 * @return {Promise<Object<string, {status: string, message: string, icon: string}>>}
 */
export async function fetchUserStatusesOf(uids, force = false) {
	const wanted = [...new Set((Array.isArray(uids) ? uids : []).filter((uid) => typeof uid === 'string' && uid !== ''))].slice(0, MAX_SINGLE_READS)
	if (wanted.length === 0) {
		return {}
	}
	const [{ default: axios }, { generateOcsUrl }] = await Promise.all([
		import('@nextcloud/axios'),
		import('@nextcloud/router'),
	])
	const now = Date.now()
	const answers = await Promise.all(wanted.map(async (uid) => {
		const hit = single.get(uid)
		if (!force && hit && now - hit.at < TTL_MS) {
			return [uid, hit.entry]
		}
		let entry = null
		try {
			const res = await axios.get(generateOcsUrl('apps/user_status/api/v1/statuses/{uid}', { uid }), {
				headers: { 'OCS-APIRequest': 'true' },
			})
			const data = res?.data?.ocs?.data
			if (data && typeof data === 'object') {
				entry = {
					status: typeof data.status === 'string' ? data.status : 'offline',
					message: typeof data.message === 'string' ? data.message : '',
					icon: typeof data.icon === 'string' ? data.icon : '',
				}
			}
		} catch {
			entry = null
		}
		single.set(uid, { at: now, entry })
		return [uid, entry]
	}))
	const byUser = {}
	for (const [uid, entry] of answers) {
		if (entry !== null) {
			byUser[uid] = entry
		}
	}
	return byUser
}

/**
 * Forget the cached statuses (tests, and a forced refresh).
 */
export function clearUserStatuses() {
	cached = null
	cachedAt = 0
	single.clear()
}
