/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 */

import axios from '@nextcloud/axios'
import { openRegisterApiPath } from './openRegisterApiPath.js'

/**
 * Stop the app's `@nextcloud/axios` client from reading an `XSRF-TOKEN` cookie.
 *
 * axios 1.21 reads that cookie through the async `window.cookieStore.get()`
 * before every same-origin request and only calls `send()` once it answers,
 * which costs 100-400 ms per request during a Chrome page load. Nextcloud
 * never sets that cookie (it sends the `requesttoken` header), so the read is
 * pure waiting. Idempotent; leaves an explicit app setting alone.
 *
 * @return {boolean} Whether the client now skips the cookie read.
 */
export function applyAxiosDefaults() {
	const defaults = axios && axios.defaults
	if (!defaults || typeof defaults !== 'object') {
		return false
	}
	if (defaults.withXSRFToken === undefined || defaults.withXSRFToken === null) {
		defaults.withXSRFToken = false
	}
	return defaults.withXSRFToken === false
}

/**
 * Send the app's `@nextcloud/axios` requests to OpenRegister's versioned
 * paths: a request interceptor maps each request URL through
 * openRegisterApiPath, so the app's own calls and the library's move
 * to `/api/v1` together once the instance's OpenRegister serves it, and stay
 * on the unversioned paths against an older one. Installed once per client.
 *
 * @param {object} [client] The axios instance; the app's `@nextcloud/axios` by default.
 * @return {boolean} Whether the client maps its requests.
 */
export function applyOpenRegisterApiVersioning(client = axios) {
	const interceptors = client && client.interceptors && client.interceptors.request
	if (!interceptors || typeof interceptors.use !== 'function') {
		return false
	}
	if (client.__cnOpenRegisterApiVersioning === true) {
		return true
	}
	interceptors.use((config) => {
		if (config && typeof config.url === 'string') {
			config.url = openRegisterApiPath(config.url)
		}
		return config
	})
	Object.defineProperty(client, '__cnOpenRegisterApiVersioning', { value: true, enumerable: false })
	return true
}
