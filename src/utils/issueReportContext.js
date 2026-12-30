/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * Gathers what the issue report dialog offers to include: the browser and
 * screen, the language and theme, and (through OpenRegister's support
 * endpoints, when the instance serves them) the installed apps and the
 * server log lines of failed requests.
 *
 * @module utils/issueReportContext
 * @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-bug-report-offers-page-environment-and-app-data
 */

import axios from '@nextcloud/axios'
import { getLanguage, getLocale } from '@nextcloud/l10n'
import { generateUrl } from '@nextcloud/router'

/**
 * Name the browser and operating system from a user-agent string.
 *
 * @param {string} userAgent The user agent.
 * @return {string} For example `Firefox 133 on Linux`, or '' when unknown.
 * @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-bug-report-offers-page-environment-and-app-data
 */
export function describeBrowser(userAgent) {
	const ua = String(userAgent || '')
	if (ua === '') {
		return ''
	}
	const browsers = [
		['Edge', /Edg(?:e|A|iOS)?\/(\d+)/],
		['Opera', /OPR\/(\d+)/],
		['Samsung Internet', /SamsungBrowser\/(\d+)/],
		['Firefox', /(?:Firefox|FxiOS)\/(\d+)/],
		['Chrome', /(?:Chrome|CriOS)\/(\d+)/],
		['Safari', /Version\/(\d+)[.\d]* (?:Mobile\/\S+ )?Safari\//],
	]
	let browser = ''
	for (const [name, pattern] of browsers) {
		const match = pattern.exec(ua)
		if (match) {
			browser = `${name} ${match[1]}`
			break
		}
	}
	const systems = [
		['Android', /Android/],
		['iOS', /iPhone|iPad|iPod/],
		['Windows', /Windows/],
		['macOS', /Mac OS X|Macintosh/],
		['ChromeOS', /CrOS/],
		['Linux', /Linux/],
	]
	const system = (systems.find(([, pattern]) => pattern.test(ua)) || [''])[0]
	if (browser && system) {
		return `${browser} on ${system}`
	}
	return browser || system
}

/**
 * The thematiq (nldesign) token set the page loaded, when it can be seen.
 *
 * @param {Document} [doc] The document.
 * @return {string} For example `rijkshuisstijl`, or ''.
 * @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-bug-report-offers-page-environment-and-app-data
 */
export function detectTokenSet(doc = typeof document !== 'undefined' ? document : null) {
	if (!doc || typeof doc.querySelectorAll !== 'function') {
		return ''
	}
	for (const link of doc.querySelectorAll('link[href]')) {
		const match = /\/(?:nldesign|thematiq)\/css\/tokens\/([^/?#]+)\.css/.exec(link.getAttribute('href') || '')
		if (match) {
			return decodeURIComponent(match[1])
		}
	}
	return ''
}

/**
 * Whether the page draws in dark mode: Nextcloud's `data-themes` names a dark
 * theme, or follows the system and the system is dark.
 *
 * @param {Document} [doc] The document.
 * @param {Window} [win] The window.
 * @return {boolean}
 * @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-bug-report-offers-page-environment-and-app-data
 */
export function isDarkMode(doc = typeof document !== 'undefined' ? document : null, win = typeof window !== 'undefined' ? window : null) {
	const themes = String((doc && doc.body && doc.body.getAttribute('data-themes')) || '')
	if (/dark/.test(themes)) {
		return true
	}
	if (themes !== '' && !/default/.test(themes)) {
		return false
	}
	try {
		return Boolean(win && typeof win.matchMedia === 'function' && win.matchMedia('(prefers-color-scheme: dark)').matches)
	} catch {
		return false
	}
}

/**
 * The environment group: Nextcloud version, browser and OS, screen size,
 * language and theme.
 *
 * @param {Window} [win] The window.
 * @return {{nextcloud: string, browser: string, screen: string, language: string, theme: string, dark: boolean}}
 * @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-bug-report-offers-page-environment-and-app-data
 */
export function collectEnvironment(win = typeof window !== 'undefined' ? window : null) {
	const doc = win && win.document
	const oc = win && win.OC
	const nav = win && win.navigator
	const screen = win && win.screen
	const viewport = win && win.innerWidth ? `${win.innerWidth}x${win.innerHeight} window` : ''
	const display = screen && screen.width ? `${screen.width}x${screen.height} screen` : ''
	let language
	try {
		const lang = getLanguage()
		const locale = getLocale()
		language = locale && locale !== lang ? `${lang} (locale ${locale})` : String(lang || '')
	} catch {
		language = (nav && nav.language) || ''
	}
	const themes = String((doc && doc.body && doc.body.getAttribute('data-themes')) || '')
	const tokenSet = detectTokenSet(doc)
	return {
		nextcloud: String((oc && oc.config && oc.config.version) || ''),
		browser: describeBrowser(nav && nav.userAgent),
		screen: [viewport, display].filter(Boolean).join(', '),
		language,
		theme: [themes, tokenSet && `token set ${tokenSet}`].filter(Boolean).join(', '),
		dark: isDarkMode(doc, win),
	}
}

/**
 * Ask OpenRegister for the Nextcloud version, the installed apps and whether
 * the user is an admin. Null when the instance does not serve the endpoint,
 * refuses it, or answers something else.
 *
 * @return {Promise<{nextcloud: {version: string}, apps: Array<{id: string, name: string, version: string}>, isAdmin: boolean}|null>}
 * @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-bug-report-offers-page-environment-and-app-data
 */
export async function fetchSupportDiagnostics() {
	try {
		const response = await axios.get(generateUrl('/apps/openregister/api/support/diagnostics'))
		const data = response && response.data
		if (!data || typeof data !== 'object' || !Array.isArray(data.apps)) {
			return null
		}
		return {
			nextcloud: data.nextcloud && typeof data.nextcloud === 'object' ? data.nextcloud : {},
			apps: data.apps.filter((app) => app && typeof app.id === 'string'),
			isAdmin: data.isAdmin === true,
		}
	} catch {
		return null
	}
}

/**
 * Ask OpenRegister (admins only) for the server log lines of the given
 * requests. Null when the endpoint is absent or refuses.
 *
 * @param {Array<string>} requestIds Nextcloud request ids.
 * @param {object} [options] Window and size.
 * @param {number} [options.minutes] How far back to look.
 * @param {number} [options.limit] Most lines to return.
 * @return {Promise<Array<{time: string, level: string, app: string, message: string, reqId: string}>|null>}
 * @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-bug-report-offers-page-environment-and-app-data
 */
export async function fetchSupportLog(requestIds, { minutes = 15, limit = 50 } = {}) {
	const ids = (requestIds || []).filter(Boolean)
	if (ids.length === 0) {
		return []
	}
	try {
		const response = await axios.get(generateUrl('/apps/openregister/api/support/log'), {
			params: { requestIds: ids.join(','), minutes, limit },
		})
		const data = response && response.data
		return data && Array.isArray(data.lines) ? data.lines : null
	} catch {
		return null
	}
}
