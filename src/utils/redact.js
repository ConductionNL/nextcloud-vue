/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * Masks personal data and secrets in text that leaves the browser, such as
 * a bug report sent to a public issue tracker. Pure functions, no DOM.
 *
 * @module utils/redact
 * @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-report-is-redacted-before-it-leaves-the-browser
 */

/** Marker for a masked email address. */
export const REDACTED_EMAIL = '[email]'
/** Marker for a masked user id or display name. */
export const REDACTED_USER = '[user]'
/** Marker for a masked IP address. */
export const REDACTED_IP = '[ip]'
/** Marker for a masked UUID. */
export const REDACTED_UUID = '[uuid]'
/** Marker for a masked token, password or other secret. */
export const REDACTED_SECRET = '[redacted]'

const SECRET_KEYS = 'access_token|refresh_token|id_token|requesttoken|token|api[_-]?key|apikey|client_secret|secret|password|passwd|pwd|passphrase|sessionid|session|authorization|auth'
const SECRET_VALUE = new RegExp(`\\b(${SECRET_KEYS})\\b(\\s*[=:]\\s*)(["']?)([^\\s&"',;]+)`, 'gi')
const AUTH_SCHEME = /\b(Bearer|Basic|Token)\s+[A-Za-z0-9._~+/=-]{8,}/g
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g
const UUID = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi
const IPV4 = /(?<![\d.])(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?![\d.])/g
const IPV6_CANDIDATE = /(?<![\w:.])[0-9a-f]{0,4}(?::[0-9a-f]{0,4}){2,7}(?![\w:])/gi
const LONG_HEX = /\b[0-9a-f]{32,}\b/gi
const LONG_BASE64 = /[A-Za-z0-9+_-]{32,}={0,2}/g

/**
 * Whether a colon-separated run is an IPv6 address rather than a time of day
 * (`12:30:45`): it must hold a `::`, or all eight groups.
 *
 * @param {string} text The candidate.
 * @return {boolean}
 */
function isIpv6(text) {
	const groups = text.split(':')
	if (groups.some((group) => group.length > 4)) {
		return false
	}
	if (text.includes('::')) {
		return text.length > 2 || text === '::'
	}
	return groups.length === 8 && groups.every((group) => group.length > 0)
}

/**
 * Escape a string for use inside a RegExp.
 *
 * @param {string} text The text.
 * @return {string}
 */
function escapeRegExp(text) {
	return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Mask emails, the current user's id and display name, IP addresses, UUIDs,
 * and tokens or secrets (`token=`, `password=`, `secret=` values, bearer
 * credentials, long hex or base64 strings).
 *
 * @param {string} text The text to mask.
 * @param {object} [user] The current user, whose names are masked as well.
 * @param {string} [user.uid] The user id.
 * @param {string} [user.displayName] The display name.
 * @return {string} The masked text.
 * @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-report-is-redacted-before-it-leaves-the-browser
 */
export function redactText(text, { uid = '', displayName = '' } = {}) {
	if (text === null || text === undefined) {
		return ''
	}
	let out = String(text)
	out = out.replace(SECRET_VALUE, (all, key, sep, quote) => `${key}${sep}${quote}${REDACTED_SECRET}`)
	out = out.replace(AUTH_SCHEME, (all, scheme) => `${scheme} ${REDACTED_SECRET}`)
	out = out.replace(EMAIL, REDACTED_EMAIL)
	out = out.replace(UUID, REDACTED_UUID)
	out = out.replace(IPV4, REDACTED_IP)
	out = out.replace(IPV6_CANDIDATE, (all) => (isIpv6(all) ? REDACTED_IP : all))
	const names = [displayName, uid]
		.map((name) => String(name || '').trim())
		.filter((name) => name.length >= 3)
		.sort((a, b) => b.length - a.length)
	for (const name of names) {
		const pattern = new RegExp(`(?<![\\p{L}\\p{N}_])${escapeRegExp(name)}(?![\\p{L}\\p{N}_])`, 'giu')
		out = out.replace(pattern, REDACTED_USER)
	}
	out = out.replace(LONG_HEX, REDACTED_SECRET)
	out = out.replace(LONG_BASE64, (all) => (/\d/.test(all) && /[A-Za-z]/.test(all) ? REDACTED_SECRET : all))
	return out
}

/**
 * A page path with no query, no fragment, and no ids or tokens: UUID
 * segments become `{uuid}`, numeric ones `{id}`, long random-looking ones
 * `{token}`, and the user's names are masked.
 *
 * @param {string} path The path, for example `/apps/dossiq/cases/<uuid>?tab=1`.
 * @param {object} [user] The current user (see redactText).
 * @return {string} For example `/apps/dossiq/cases/{uuid}`.
 * @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-report-is-redacted-before-it-leaves-the-browser
 */
export function sanitizePath(path, user = {}) {
	const bare = String(path || '').split('#')[0].split('?')[0]
	const segments = bare.split('/').map((segment) => {
		let decoded = segment
		try {
			decoded = decodeURIComponent(segment)
		} catch {
			// A malformed escape stays as written.
		}
		if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(decoded)) {
			return '{uuid}'
		}
		if (/^\d+$/.test(decoded)) {
			return '{id}'
		}
		if (decoded.length >= 16 && /\d/.test(decoded) && /^[A-Za-z0-9+_=.-]+$/.test(decoded)) {
			return '{token}'
		}
		return redactText(decoded, user)
	})
	return segments.join('/')
}
