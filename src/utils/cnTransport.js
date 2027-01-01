/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Where the runtime sends its requests: the one piece of state the public host
 * mode changes (ADR-084). `configureCnFetch` (and `mountCnApp` with a host)
 * write it; the URL prefix and header helpers in `headers.js` and `cnFetch`
 * read it, so every request the library makes follows the host from one
 * place. Components never read it: a component that needs to know the host
 * carries a Nextcloud dependency it should not have.
 *
 * @module utils/cnTransport
 * @spec openspec/specs/public-manifest-runtime/spec.md#requirement-public-transport-must-use-a-bearer-credential-and-must-not-leak-it
 */

/** The hosts the runtime can boot under. */
export const CN_HOSTS = ['nextcloud', 'public']

let transport = { host: 'nextcloud', baseUrl: '', credential: null }

/**
 * Set the transport. Values are checked by the caller (`configureCnFetch`).
 *
 * @param {{host: string, baseUrl: string, credential: (string|(() => string)|null)}} next The transport.
 */
export function setCnTransport(next) {
	transport = next
}

/**
 * The current transport.
 *
 * @return {{host: string, baseUrl: string, credential: (string|(() => string)|null)}} The transport.
 */
export function cnTransport() {
	return transport
}

/**
 * True when the runtime runs at a public origin, not inside Nextcloud.
 *
 * @return {boolean} Whether the host is `public`.
 */
export function isPublicTransport() {
	return transport.host === 'public'
}

let pageCredential = ''

/**
 * Set the token of the routed public page (`public: true`), or '' to clear it.
 * Only the shell (CnAppRoot) writes it, from the route; it travels as the
 * bearer credential and is redacted from errors like the host credential.
 *
 * @param {string|null} token The page token.
 * @spec openspec/changes/public-and-chromeless-pages/specs/app-root/spec.md
 */
export function setPageCredential(token) {
	pageCredential = typeof token === 'string' ? token : ''
}

/**
 * Whether a request goes to this page's own origin: a relative url, or an
 * absolute one on `window.location.origin`. A public page's token is only
 * ever sent there, never to another host.
 *
 * @param {string} url The request url.
 * @param {string} [baseURL] The request's base url, when it has one.
 * @return {boolean} True for a same-origin request.
 * @spec openspec/changes/public-and-chromeless-pages/specs/app-root/spec.md#requirement-a-public-page-must-not-leak-its-token
 */
export function isSameOriginRequest(url, baseURL = '') {
	const origin = typeof window !== 'undefined' && window.location ? window.location.origin : ''
	const raw = String(url ?? '')
	const base = String(baseURL ?? '')
	const target = /^[a-z][a-z0-9+.-]*:|^\/\//i.test(raw) ? raw : (base !== '' ? base.replace(/\/+$/, '') + '/' + raw.replace(/^\/+/, '') : raw)
	if (!/^[a-z][a-z0-9+.-]*:|^\/\//i.test(target)) {
		return true
	}
	try {
		return origin !== '' && new URL(target, origin).origin === origin
	} catch {
		return false
	}
}

/**
 * The token of the routed public page, or ''.
 *
 * @return {string} The page credential.
 */
export function currentPageCredential() {
	return pageCredential
}

/**
 * The bearer credential, resolved: the routed public page's token first, else the host credential.
 *
 * @return {string} The credential, or ''.
 */
export function currentCredential() {
	if (pageCredential !== '') {
		return pageCredential
	}
	const c = transport.credential
	const value = typeof c === 'function' ? c() : c
	return typeof value === 'string' ? value : ''
}
