/**
 * SPDX-FileCopyrightText: 2027 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * An index page finishes a hosted sign-in on return (nextcloud-vue#4005):
 * a network's consent screen sends the browser back to the page path with
 * `connected=ok`, and the page's `returnAction` endpoint attaches the
 * credential for the route's `:id`.
 *
 * @spec openspec/changes/index-connect-action/specs/manifest-actions/spec.md#requirement-an-index-page-finishes-a-hosted-sign-in-on-return
 */
import { translate as t } from '@nextcloud/l10n'
import { dispatchAction } from '../../utils/actionsDispatcher.js'

/** The query key a consent screen's return carries. */
export const CONNECTED_QUERY_KEY = 'connected'

/**
 * The api-call a `returnAction` stands for: a URL, or `{ url, method?,
 * successMessage?, errorMessage? }`. Null when it names no URL.
 *
 * @param {(string|object|null|undefined)} returnAction The page's returnAction.
 * @return {object|null} The api-call action.
 */
export function returnApiCall(returnAction) {
	const spec = typeof returnAction === 'string' ? { url: returnAction } : (returnAction && typeof returnAction === 'object' ? returnAction : null)
	if (!spec || typeof spec.url !== 'string' || spec.url === '') {
		return null
	}
	return {
		type: 'api-call',
		url: spec.url,
		method: spec.method || 'POST',
		successMessage: spec.successMessage || t('nextcloud-vue', 'The account is connected.'),
		errorMessage: spec.errorMessage,
		refresh: true,
	}
}

/**
 * Finish a hosted sign-in when the page is opened with `connected` in its
 * query. `connected=ok` calls the returnAction once with the route's `:id`
 * as `@objectId`; the call's own toast and page refresh report it and
 * reload the list. Any other value shows an error note and calls nothing.
 * Either way `connected` leaves the query, so a reload does not repeat it.
 *
 * @param {object} options The page's state.
 * @param {(string|object|null|undefined)} options.returnAction The page's returnAction.
 * @param {object} options.route The current route (`query`, `params`).
 * @param {object} [options.router] The router, to drop `connected` from the query.
 * @param {function(string): void} [options.notifyError] Shows an error note (default: @nextcloud/dialogs showError).
 * @param {function(object, object): Promise<object>} [options.dispatch] Runs the call (default: dispatchAction).
 * @return {Promise<string>} `called`, `refused` or `none`.
 */
export async function finishReturn({ returnAction, route, router, notifyError, dispatch = dispatchAction }) {
	const query = (route && route.query) || {}
	const call = returnApiCall(returnAction)
	if (!call || !(CONNECTED_QUERY_KEY in query)) {
		return 'none'
	}
	if (router && typeof router.replace === 'function') {
		const rest = { ...query }
		delete rest[CONNECTED_QUERY_KEY]
		Promise.resolve(router.replace({ path: route.path, query: rest })).catch(() => {})
	}
	if (query[CONNECTED_QUERY_KEY] !== 'ok') {
		const show = notifyError || (await import('@nextcloud/dialogs')).showError
		show(t('nextcloud-vue', 'The account could not be connected.'))
		return 'refused'
	}
	const id = route.params && route.params.id
	const objectId = typeof id === 'string' || typeof id === 'number' ? String(id) : ''
	// The id comes decoded from the address; an id that could step to another
	// path (`/`, a backslash, `?`, `#`, `..`) or no id at all calls nothing.
	if (call.url.includes('@objectId') && (objectId === '' || /[/\\?#]|\.\./.test(objectId))) {
		const show = notifyError || (await import('@nextcloud/dialogs')).showError
		show(t('nextcloud-vue', 'The account could not be connected.'))
		return 'refused'
	}
	await dispatch(call, { tokenCtx: objectId ? { objectId: encodeURIComponent(objectId) } : {} })
	return 'called'
}
