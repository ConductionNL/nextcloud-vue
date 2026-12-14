/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * ncDashboardWidgetList: the widgets Nextcloud's dashboard has registered,
 * asked once per page.
 *
 * @module utils/ncDashboardWidgetList
 */

import axios from '@nextcloud/axios'
import { generateOcsUrl } from '@nextcloud/router'

/** @type {Promise<object|null>|null} The one request of this page, while it holds an answer. */
let request = null

/**
 * The registered dashboard widgets, keyed by id, from
 * `/apps/dashboard/api/v1/widgets`. Asked once per page; a failed or
 * malformed answer resolves to `null` (unknown) and is asked again next time.
 *
 * @return {Promise<object|null>} The widgets by id, or null when unknown.
 */
export function fetchNcDashboardWidgetList() {
	if (request === null) {
		request = axios.get(generateOcsUrl('/apps/dashboard/api/v1/widgets'))
			.then((response) => {
				const data = response && response.data && response.data.ocs ? response.data.ocs.data : null
				return data && typeof data === 'object' && !Array.isArray(data) ? data : null
			})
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
