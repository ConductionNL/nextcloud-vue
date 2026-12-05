/**
 * Nextcloud user autocomplete helpers.
 *
 * Resolves real Nextcloud users for the schema-driven form's user-picker
 * (a property marked `referenceType: 'nextcloud-user'` or `format: 'user'`).
 * Backed by the core autocomplete OCS endpoint, which is available to every
 * authenticated user (unlike the admin-only `cloud/users` provisioning API).
 *
 * Options are mapped to `{ id: <uid>, label: <display name> }` so the picker
 * stores the stable UID string while showing the human name.
 *
 * @module utils/userAutocomplete
 */

import { getCurrentUser } from '@nextcloud/auth'
import axios from '@nextcloud/axios'
import { generateOcsUrl } from '@nextcloud/router'
import { fetchAutocompleteNow } from './autocompleteNow.js'
import { isAnswered, markAnswered, recallName, rememberName } from './rememberedNames.js'

/**
 * The signed-in user as a picker option, or null when nobody is signed in.
 *
 * Core autocomplete never returns the person who searches (it is built for
 * sharing, and you do not share with yourself), so a picker backed by it
 * alone cannot assign a task to yourself.
 *
 * @spec openspec/changes/audit-round-lib-fixes/specs/schema-utilities/spec.md
 * @return {{id: string, label: string, displayName: string, subline: string}|null} The option.
 */
function currentUserOption() {
	let user
	try {
		user = getCurrentUser()
	} catch {
		return null
	}
	if (!user || !user.uid) {
		return null
	}
	const name = user.displayName || String(user.uid)
	return { id: String(user.uid), label: name, displayName: name, subline: '' }
}

/**
 * Whether the current-user option matches a search term (uid or display
 * name contains the term, ignoring case). An empty term matches.
 *
 * @param {object} option The current-user option.
 * @param {string} query The search term.
 * @return {boolean} True when it matches.
 */
function matchesQuery(option, query) {
	const q = String(query || '').trim().toLowerCase()
	if (q === '') {
		return true
	}
	return option.id.toLowerCase().includes(q) || option.label.toLowerCase().includes(q)
}

/**
 * Map one autocomplete suggestion to a picker option, keeping only user
 * results. The OCS payload uses `id` for the UID, `label` for the display
 * name and `source` (`users`) / `shareType` (`0`) to mark a user entry.
 *
 * @param {object} suggestion A single autocomplete suggestion object.
 * @return {{id: string, label: string, displayName: string, subline: string}|null} Option or null when it isn't a user.
 */
function toUserOption(suggestion) {
	if (!suggestion || typeof suggestion !== 'object') {
		return null
	}
	const isUser = suggestion.source === 'users'
		|| suggestion.shareType === 0
		|| (suggestion.value && suggestion.value.shareType === 0)
	if (!isUser) {
		return null
	}
	const uid = suggestion.id
		|| (suggestion.value && suggestion.value.shareWith)
	if (uid === undefined || uid === null || uid === '') {
		return null
	}
	const name = suggestion.label || String(uid)
	return {
		id: String(uid),
		label: name,
		// NcSelectUsers reads `displayName` specifically (label: "displayName"
		// on the underlying NcSelect, and NcListItemIcon's `name` prop).
		displayName: name,
		subline: suggestion.subline || '',
	}
}

/**
 * Search Nextcloud users by name/UID via the core autocomplete OCS endpoint.
 *
 * Fails soft: any network/HTTP error resolves to an empty list (the caller —
 * CnFormDialog — degrades to a plain text input on repeated failure) and the
 * error is swallowed so the console isn't spammed during typing.
 *
 * @param {string} [query] The search term (empty loads an initial page).
 * @param {object} [options] Tuning options.
 * @param {number} [options.limit] Max results (default 25).
 * @param {boolean} [options.includeCurrentUser] Add the signed-in user when they match (default true; a mention list passes false).
 * @return {Promise<Array<{id: string, label: string, subline: string}>>} Picker options.
 */
export async function searchNextcloudUsers(query = '', options = {}) {
	const { limit = 25, includeCurrentUser = true } = options
	try {
		const url = generateOcsUrl('core/autocomplete/get')
		const response = await axios.get(url, {
			headers: {
				'OCS-APIRequest': 'true',
				Accept: 'application/json',
			},
			params: {
				search: query || '',
				itemType: ' ',
				itemId: ' ',
				'shareTypes[]': 0,
				limit,
			},
		})
		// OCS envelope: { ocs: { data: [ ... ] } }; tolerate a bare array too.
		const data = response
			&& response.data
			&& response.data.ocs
			&& response.data.ocs.data
		const list = Array.isArray(data)
			? data
			: (Array.isArray(response && response.data) ? response.data : [])
		const found = list
			.map(toUserOption)
			.filter((opt) => opt !== null)
		return includeCurrentUser ? withCurrentUser(found, query) : found
	} catch {
		return []
	}
}

/**
 * Search Nextcloud groups by name via the same core autocomplete endpoint
 * (`shareTypes[]=1`), so the instance's sharing restrictions apply. Fails soft:
 * any error resolves to [].
 *
 * @param {string} [query] The search term (empty loads an initial page).
 * @param {object} [options] Tuning options.
 * @param {number} [options.limit] Max results (default 25).
 * @return {Promise<Array<{id: string, label: string, displayName: string, subline: string}>>} Group options, `id` being the group id.
 */
export async function searchNextcloudGroups(query = '', options = {}) {
	const { limit = 25 } = options
	try {
		const response = await axios.get(generateOcsUrl('core/autocomplete/get'), {
			headers: { 'OCS-APIRequest': 'true', Accept: 'application/json' },
			params: { search: query || '', itemType: ' ', itemId: ' ', 'shareTypes[]': 1, limit },
		})
		const data = response && response.data && response.data.ocs && response.data.ocs.data
		const list = Array.isArray(data) ? data : (Array.isArray(response && response.data) ? response.data : [])
		return list
			.filter((s) => s && typeof s === 'object' && (s.source === 'groups' || s.shareType === 1 || (s.value && s.value.shareType === 1)))
			.map((s) => {
				const gid = s.id || (s.value && s.value.shareWith)
				const name = s.label || String(gid)
				return gid ? { id: String(gid), label: name, displayName: name, subline: s.subline || '' } : null
			})
			.filter((opt) => opt !== null)
	} catch {
		return []
	}
}

/**
 * Put the signed-in user first in a result list when they match the search
 * and the server left them out.
 *
 * @spec openspec/changes/audit-round-lib-fixes/specs/schema-utilities/spec.md
 * @param {Array<object>} options The server's options.
 * @param {string} query The search term.
 * @return {Array<object>} The options, the current user included when they match.
 */
function withCurrentUser(options, query) {
	const me = currentUserOption()
	if (!me || !matchesQuery(me, query) || options.some((opt) => opt.id === me.id)) {
		return options
	}
	return [me, ...options]
}

/**
 * Resolve a single user UID to a `{ id, label }` option for edit-mode display.
 * Tries the autocomplete endpoint with the UID as the query and matches the
 * exact UID; falls back to `{ id: uid, label: uid }` so the select always
 * shows at least the stored UID even when the name can't be resolved.
 *
 * @param {string} uid The stored user UID.
 * @return {Promise<{id: string, label: string}>} The resolved option.
 */
export async function resolveNextcloudUser(uid) {
	const fallback = { id: String(uid), label: String(uid) }
	if (uid === undefined || uid === null || uid === '') {
		return fallback
	}
	// The server never returns the signed-in user, so their own uid would
	// otherwise fall back to the bare uid.
	const me = currentUserOption()
	if (me && me.id === String(uid)) {
		return me
	}
	const remembered = rememberedUserOption(String(uid))
	if (remembered) {
		return remembered
	}
	return lookUpUser(String(uid), fallback)
}

/**
 * The option for a uid whose name this tab resolved in the last minutes, or
 * null.
 *
 * @spec openspec/changes/display-names-remembered-per-tab/specs/data-display/spec.md#requirement-a-resolved-display-name-is-remembered-in-the-tab-for-five-minutes
 * @param {string} uid The user id.
 * @return {{id: string, label: string, displayName: string, subline: string}|null} The option.
 */
function rememberedUserOption(uid) {
	const name = recallName('user', uid)
	return name ? { id: uid, label: name, displayName: name, subline: '' } : null
}

/**
 * The lookups of `resolveNextcloudUser` still running, by uid.
 *
 * @type {Map<string, Promise<{id: string, label: string}>>}
 */
const USER_LOOKUPS_IN_FLIGHT = new Map()

/**
 * Look a uid up through the autocomplete endpoint, sharing a lookup of the
 * same uid that is still running.
 *
 * A record page names the same person in several places at once (the header
 * meta line, a data card, an assignee field), each resolving the name on its
 * own; a case page asked `core/autocomplete/get?search=<uid>` twice per open.
 * A lookup is shared only while it runs: once it settles the uid is forgotten,
 * so a later lookup asks again.
 *
 * @param {string} uid The user id.
 * @param {{id: string, label: string}} fallback The answer when no user matches.
 * @return {Promise<{id: string, label: string}>} The resolved option.
 * @spec openspec/changes/detail-page-record-read-once/specs/detail-page-record-read/spec.md#requirement-a-user-name-lookup-that-is-running-is-shared
 */
function lookUpUser(uid, fallback) {
	if (USER_LOOKUPS_IN_FLIGHT.has(uid)) {
		return USER_LOOKUPS_IN_FLIGHT.get(uid)
	}
	// searchNextcloudUsers answers [] on failure too, so only a match counts as answered.
	return shareLookup(uid, searchNextcloudUsers(uid).then((results) => markAnswered(results.find((opt) => opt.id === uid)) || fallback))
}

/**
 * Resolve a uid like {@link resolveNextcloudUser}, but send the request now,
 * in the calling task, so it runs beside a render that is about to show the
 * user (a list page calls this when its rows arrive, before the cells
 * mount). A lookup of the same uid already running is shared, and the cells'
 * own lookups share this one while it runs.
 *
 * @spec openspec/changes/detail-page-record-read-once/specs/detail-page-record-read/spec.md#requirement-a-user-name-lookup-that-is-running-is-shared
 * @param {string} uid The stored user UID.
 * @return {Promise<{id: string, label: string}>} The resolved option.
 */
export function primeNextcloudUser(uid) {
	const fallback = { id: String(uid), label: String(uid) }
	if (uid === undefined || uid === null || uid === '') {
		return Promise.resolve(fallback)
	}
	const id = String(uid)
	const me = currentUserOption()
	if (me && me.id === id) {
		return Promise.resolve(me)
	}
	const remembered = rememberedUserOption(id)
	if (remembered) {
		return Promise.resolve(remembered)
	}
	if (USER_LOOKUPS_IN_FLIGHT.has(id)) {
		return USER_LOOKUPS_IN_FLIGHT.get(id)
	}
	// The server's answer, a match or none, is marked answered; a failed request is not.
	const lookup = fetchAutocompleteNow(id, 0).then(
		(list) => markAnswered(list.map(toUserOption).find((opt) => opt !== null && opt.id === id) || { ...fallback }),
		() => fallback,
	)
	return shareLookup(id, lookup)
}

/**
 * Keep a running lookup of `uid` for other callers until it settles, and
 * remember the name it finds for the tab (a uid fallback is kept only when
 * the server answered it).
 *
 * @spec openspec/changes/display-names-remembered-per-tab/specs/data-display/spec.md#requirement-a-resolved-display-name-is-remembered-in-the-tab-for-five-minutes
 * @spec openspec/changes/answered-names-remembered/specs/data-display/spec.md#requirement-a-name-lookup-the-server-answered-is-remembered-even-when-it-names-the-id
 * @param {string} uid The user id.
 * @param {Promise<{id: string, label: string}>} lookup The lookup.
 * @return {Promise<{id: string, label: string}>} The same lookup.
 */
function shareLookup(uid, lookup) {
	USER_LOOKUPS_IN_FLIGHT.set(uid, lookup)
	lookup.then((option) => {
		if (option && typeof option.label === 'string') {
			rememberName('user', uid, option.label, isAnswered(option))
		}
	}, () => {})
	const forget = () => {
		if (USER_LOOKUPS_IN_FLIGHT.get(uid) === lookup) {
			USER_LOOKUPS_IN_FLIGHT.delete(uid)
		}
	}
	lookup.then(forget, forget)
	return lookup
}
