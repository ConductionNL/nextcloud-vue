/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * ncDashboardWidgetList: the widgets Nextcloud's dashboard has registered,
 * asked once per page.
 *
 * @module utils/ncDashboardWidgetList
 */

import { loadNcWidgetList } from './ncWidgetSource.js'

/** @type {Promise<object|null>|null} The one request of this page, while it holds an answer. */
let request = null

/**
 * The registered dashboard widgets, keyed by id, from
 * the configured widget source (`/apps/dashboard/api/v1/widgets` by default). Asked once per page; a failed or
 * malformed answer resolves to `null` (unknown) and is asked again next time.
 *
 * @return {Promise<object|null>} The widgets by id, or null when unknown.
 */
export function fetchNcDashboardWidgetList() {
	if (request === null) {
		request = loadNcWidgetList()
			.catch(() => null)
			.then((list) => {
				if (list === null) {
					request = null
				}
				return list
			})
	}
	return request
}

/**
 * Forget the page's answer, so the next call asks again (tests, or after an
 * app was enabled).
 *
 * @return {void}
 */
export function resetNcDashboardWidgetList() {
	request = null
}
