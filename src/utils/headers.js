import { generateUrl } from '@nextcloud/router'
import { cnTransport, currentCredential, currentPageCredential, isPublicTransport } from './cnTransport.js'
import { openRegisterApiPath } from './openRegisterApiPath.js'
import { userLanguageTag } from './userLanguage.js'

/**
 * Prefix an app-absolute URL path the way `generateUrl()` would: the instance
 * webroot, plus `/index.php` unless Nextcloud reports working URL rewriting.
 *
 * On an instance without pretty URLs the bare `/apps/<app>/api/...` form is
 * not routed at all and answers the web server's own 404, which is why every
 * internal API path has to pass through here or through `generateUrl()`.
 *
 * Only the PREFIX comes from `generateUrl()`: the path itself is appended
 * untouched, because `generateUrl()` URL-encodes any `{placeholder}` it cannot
 * fill, and callers pass templates filled later and JSON query values.
 *
 * Idempotent, and inert on anything that is not an app-absolute path, since it
 * is wrapped around hundreds of call sites: an absolute or protocol-relative
 * URL, a scheme (`data:`, `blob:`, `mailto:`), a document-relative path, or a
 * path already carrying the webroot or `/index.php` comes back unchanged.
 * `/ocs/`, `/remote.php` and `/public.php` get the webroot only, as they are
 * never served behind `/index.php`.
 *
 * A deprecated unversioned OpenRegister API path comes back as its `/api/v1/`
 * successor when the instance serves one ({@link openRegisterApiPath}), so the
 * `fetch()` calls wrapped around this move with the axios calls.
 *
 * @param {string} path URL path (e.g. '/apps/openregister/api/objects')
 * @return {string} The path as the instance routes it
 */
export function prefixUrl(path) {
	return openRegisterApiPath(prefixAppPath(path))
}

/**
 * The webroot and `/index.php` prefix of {@link prefixUrl}, without the
 * OpenRegister path mapping.
 *
 * On a public host (`configureCnFetch({ host: 'public' })`) there is no
 * Nextcloud to route through: an app-absolute path resolves from the
 * configured `baseUrl` and `generateUrl` is not called.
 *
 * @param {string} path URL path
 * @return {string} The path as the instance routes it
 * @spec openspec/specs/public-manifest-runtime/spec.md#requirement-a-manifest-must-render-with-no-nextcloud-globals-present
 */
export function prefixAppPath(path) {
	if (typeof path !== 'string' || path === '') {
		return path
	}
	// Absolute URL, protocol-relative URL, or any scheme (data:, blob:, mailto:).
	if (/^[a-z][a-z0-9+.-]*:/i.test(path) || path.startsWith('//')) {
		return path
	}
	// Only app-absolute paths are ours to prefix.
	if (!path.startsWith('/')) {
		return path
	}
	if (isPublicTransport()) {
		const base = cnTransport().baseUrl
		return base && !path.startsWith(base + '/') ? base + path : path
	}
	// `generateUrl('/')` is `<webroot>[/index.php]/`; the webroot is that minus `/index.php`.
	const prefix = generateUrl('/', {}).replace(/\/$/, '')
	const root = prefix.replace(/\/index\.php$/, '')
	if (path.startsWith('/index.php') || (root && (path === root || path.startsWith(root + '/')))) {
		return path
	}
	if (/^\/(ocs|remote\.php|public\.php)(\/|$)/.test(path)) {
		return root + path
	}
	return prefix + path
}

/**
 * Build standard Nextcloud request headers for API calls.
 *
 * Includes the CSRF request token and OCS API request header
 * required by Nextcloud's API layer.
 *
 * Two call shapes are supported:
 *
 *   1. **Positional (back-compat)** — `buildHeaders(contentType)`.
 *      Returns the same object the v1 signature did.
 *
 *   2. **Options object** — `buildHeaders({ contentType?, organisationUuid?, targetLanguage? })`.
 *      When `organisationUuid` is a non-empty string the returned object
 *      includes `X-OpenRegister-Organisation: <uuid>`. The header is the
 *      FE side of the `multi-tenancy-context` capability and is consumed
 *      by OR's MultiTenancyTrait.
 *      When `targetLanguage` is a non-empty BCP-47 string the returned
 *      object includes `X-Translation-Target-Language: <bcp47>`. The
 *      header is the FE side of the `i18n-source-of-truth` write
 *      contract — OR stamps the value into `_translations[<bcp47>]`
 *      instead of overwriting the source row. See the
 *      `i18n-language-negotiation-getters` change.
 *
 * @param {string|object} [opts] Content-Type string (back-compat) or options object.
 * @param {string} [opts.contentType] Content-Type header value
 * @param {string} [opts.organisationUuid] Active organisation UUID for the request
 * @param {string} [opts.targetLanguage] BCP-47 target language for translation writes
 * @return {object} Headers object for use with fetch()
 * @spec openspec/specs/public-manifest-runtime/spec.md#requirement-a-manifest-must-render-with-no-nextcloud-globals-present
 */
export function buildHeaders(opts = 'application/json') {
	let contentType = 'application/json'
	let organisationUuid = null
	let targetLanguage = null

	if (typeof opts === 'string') {
		// v1 positional signature: buildHeaders(contentType)
		contentType = opts
	} else if (opts === null) {
		// v1 positional signature: buildHeaders(null) — explicit "no Content-Type"
		contentType = null
	} else if (opts && typeof opts === 'object') {
		// Options-object signature
		if (Object.hasOwn(opts, 'contentType')) {
			contentType = opts.contentType
		}
		if (typeof opts.organisationUuid === 'string' && opts.organisationUuid.length > 0) {
			organisationUuid = opts.organisationUuid
		}
		if (typeof opts.targetLanguage === 'string' && opts.targetLanguage.length > 0) {
			targetLanguage = opts.targetLanguage
		}
	}

	// A public host has no Nextcloud session: the bearer credential, and no
	// requesttoken or OCS header.
	const credential = isPublicTransport() ? currentCredential() : ''
	const headers = isPublicTransport()
		? (credential ? { Authorization: `Bearer ${credential}` } : {})
		: {
				requesttoken: typeof OC !== 'undefined' ? OC.requestToken : '',
				'OCS-APIREQUEST': 'true',
			}
	// A public page inside a Nextcloud app (`public: true`) sends its route
	// token as the bearer credential to its `#[PublicPage]` endpoints.
	const pageCredential = isPublicTransport() ? '' : currentPageCredential()
	if (pageCredential) {
		headers.Authorization = `Bearer ${pageCredential}`
	}
	if (contentType) {
		headers['Content-Type'] = contentType
	}
	// A signed-in page asks for its user's Nextcloud language, not the browser's (OpenRegister negotiates on it).
	const language = isPublicTransport() ? '' : userLanguageTag()
	if (language) {
		headers['Accept-Language'] = language
	}
	if (organisationUuid) {
		headers['X-OpenRegister-Organisation'] = organisationUuid
	}
	if (targetLanguage) {
		headers['X-Translation-Target-Language'] = targetLanguage
	}
	return headers
}

/**
 * Capitalize the first letter of a string.
 *
 * @param {string} str Input string
 * @return {string} Capitalized string
 */
export function capitalize(str) {
	return str.charAt(0).toUpperCase() + str.slice(1)
}

/**
 * Build a query string from a params object.
 *
 * Array values are serialized with PHP bracket notation (`key[]=a&key[]=b`)
 * so the Nextcloud/OpenRegister backend parses them as an array — a plain
 * repeated `key=a&key=b` collapses to the last value in PHP. A plain object
 * under a filter key is a set of operators and goes out in bracket form
 * (`{ deadline: { lt: 'x' } }` becomes `deadline[lt]=x`); a key already
 * written that way (`'deadline[lt]'`) passes through unchanged, also when its
 * range bound is a one-item list (`{ 'size[gte]': ['5'] }` becomes `size[gte]=5`). Reserved keys
 * that start with `_` keep their JSON form (`_order`). Skips
 * null/undefined/empty values.
 *
 * @spec openspec/specs/link-cards-page/spec.md#requirement-a-filter-operator-is-serialised-in-bracket-form
 *
 * @param {object} params Key-value pairs for query parameters
 * @return {string} Query string including leading '?' or empty string
 */
export function buildQueryString(params = {}) {
	const queryParams = new URLSearchParams()

	for (const [key, value] of Object.entries(params)) {
		if (value === undefined || value === null || value === '') {
			continue
		}
		if (Array.isArray(value) && value.length === 0) {
			continue
		}
		if (typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === 0) {
			continue
		}
		const operatorValues = Array.isArray(value) && /\[(gt|gte|lt|lte)\]$/.test(key)
			? value.filter((item) => item !== undefined && item !== null && item !== '')
			: null
		if (operatorValues && operatorValues.length === 1) {
			// A one-value operator key (`'size[gte]': ['5']`, a header range
			// bound) goes out as `size[gte]=5`; `size[gte][]=5` reaches PHP as
			// an array operand and the filter matches nothing.
			queryParams.set(key, String(operatorValues[0]))
		} else if (Array.isArray(value)) {
			// PHP needs `key[]` to receive repeated params as an array;
			// without the brackets only the last value survives server-side.
			const arrayKey = key.endsWith('[]') ? key : `${key}[]`
			for (const item of value) {
				if (item !== undefined && item !== null && item !== '') {
					queryParams.append(arrayKey, String(item))
				}
			}
		} else if (typeof value === 'object' && !key.startsWith('_')) {
			// A filter operator: `{ deadline: { lt: '2026-10-06' } }` goes out
			// as `deadline[lt]=2026-10-06`, the form OpenRegister reads. As
			// JSON it reached the database as the literal value and a date
			// column answered 500. Reserved `_` keys (`_order`) keep JSON.
			for (const [op, operand] of Object.entries(value)) {
				if (operand === undefined || operand === null || operand === '') {
					continue
				}
				if (Array.isArray(operand)) {
					for (const item of operand) {
						if (item !== undefined && item !== null && item !== '') {
							queryParams.append(`${key}[${op}][]`, String(item))
						}
					}
				} else if (typeof operand === 'object') {
					queryParams.set(`${key}[${op}]`, JSON.stringify(operand))
				} else {
					queryParams.set(`${key}[${op}]`, String(operand))
				}
			}
		} else if (typeof value === 'object') {
			queryParams.set(key, JSON.stringify(value))
		} else {
			queryParams.set(key, String(value))
		}
	}

	const str = queryParams.toString()
	return str ? '?' + str : ''
}
