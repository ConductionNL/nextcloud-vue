/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * useEndpointSource — ONE coherent endpoint data binding for the abstract
 * widgets (stat / delta / chart / object-table). A manifest-authored
 * `endpointSource` block reads an arbitrary app REST endpoint (a bespoke
 * analytics controller, a summary aggregation OpenRegister can't express)
 * and hands the widget the payload at a dot-path of the response:
 *
 * ```js
 * endpointSource: {
 *   url: '/apps/pipelinq/api/analytics/overview', // app-relative (generateUrl) or absolute path
 *   method: 'GET',                                // 'GET' (default) | 'POST' (params become the JSON body)
 *   params: { period: '@workspace.datePreset?' }, // SAME token grammar as widget filters
 *   responsePath: 'summary',                      // dot-path pluck of the payload (default: whole body)
 * }
 * ```
 *
 * `params` values pass through the SAME token resolution widget filters use
 * (`resolveFilterTokens`): `@me`, `@today` / `@today±Nd`, `@monthStart`,
 * `@workspace.<key>` / `@config.<key>` (with the trailing-`?` OPTIONAL
 * convention — an unresolved optional param is dropped, an unresolved
 * REQUIRED one blocks the fetch), `@objectId` / `@object.<field>` on detail
 * pages. The `url` itself may interpolate `@page.*` / `@workspace.*` /
 * `@config.*` / `@objectId` / `@object.*` tokens inline (unresolved URL
 * tokens collapse to an empty string so a literal `@page.period` never hits
 * the wire).
 *
 * Requests are SHARED: one in-flight promise + short-TTL cache entry per
 * `(method, url, resolved params)` — the same per-period caching semantics
 * pipelinq's `dashboardData.js` used, so four KPI tiles reading the same
 * overview endpoint issue ONE request per render pass. `responsePath`
 * plucking happens per subscriber, after the shared response resolves.
 *
 * Refresh signal — grounded in the library's own event-bus channels (the
 * mechanism `CnActionsMenu` broadcasts on): the composable subscribes to
 * `cn:page:refresh` (the page-level Refresh action → every endpoint source
 * force-refetches past the cache) and, when a `widgetId` option is given,
 * to `cn:widget:refresh` with a matching `widgetId` payload (the per-widget
 * Refresh action). App-LOCAL refresh signals (e.g. a `Vue.observable` token
 * like pipelinq's `refreshDashboardData()`) are not observable from the
 * library — for those, pass the reactive token as the `refreshKey` option
 * and bump it; every bump force-refetches.
 *
 * @module composables/useEndpointSource
 */

import { subscribe, unsubscribe } from '@nextcloud/event-bus'
import { computed, getCurrentScope, onScopeDispose, ref, unref, watch } from 'vue'
import { interpolateUrlTokens } from '../utils/interpolateUrlTokens.js'
import {
	dropOptionalUnresolved,
	hasUnresolvedTokens,
	resolveFilterTokens,
} from '../utils/resolveFilterTokens.js'

export { interpolateUrlTokens }

/**
 * Cache TTL for shared endpoint responses — 5 minutes, matching the
 * per-period dashboard cache the fleet apps used (pipelinq dashboardData.js).
 *
 * @type {number}
 */
export const ENDPOINT_SOURCE_TTL_MS = 5 * 60 * 1000

/**
 * Minimum time a FORCED refetch (a Refresh action, a `refreshKey` bump) keeps
 * `loading` true. A refresh against a fast endpoint settles in a few
 * milliseconds — too briefly for the widget's loading state to be perceived,
 * so the click reads as having done nothing. Only the loading FLAG is held;
 * the fresh data lands the moment the response arrives. Initial and
 * signature-change loads are not held — first paint should never wait.
 *
 * @type {number}
 */
export const MIN_FORCED_LOADING_MS = 400

/** Event-bus channel the page-level Refresh action broadcasts on. */
const PAGE_REFRESH_CHANNEL = 'cn:page:refresh'

/** Event-bus channel the per-widget Refresh action broadcasts on. */
const WIDGET_REFRESH_CHANNEL = 'cn:widget:refresh'

/**
 * Module-level response cache: cacheKey → `{ promise, timestamp }`.
 * Shared across every widget instance in the page so identical requests
 * dedupe to one in-flight promise (pipelinq `cached()` semantics: an
 * errored fetch drops its entry so the next mount retries).
 *
 * @type {Map<string, {promise: Promise<unknown>, timestamp: number}>}
 */
const responseCache = new Map()

// Per cache key: when a `refreshInterval` poll last forced a fresh read. The
// other widgets on that source that poll in the same round read that answer
// instead of sending their own request.
const pollReads = new Map()

/**
 * Read a dot-path off an object (e.g. `"data.totalLeads"`, `"series.0.value"`).
 * Returns the object itself for an empty path and `undefined` when any
 * segment is missing.
 *
 * @param {unknown} obj The source object.
 * @param {string} [path] The dot-path.
 * @return {unknown} The resolved value or undefined.
 */
export function getByPath(obj, path) {
	if (path === undefined || path === null || path === '') {
		return obj
	}
	return String(path).split('.').reduce(
		(o, k) => (o === null || o === undefined ? undefined : o[k]),
		obj,
	)
}

/**
 * Resolve an `endpointSource` config against a token context into a concrete
 * request descriptor. `params` run through the SAME `resolveFilterTokens`
 * grammar widget filters use; optional (`…?`) tokens that stay unresolved are
 * dropped, and a REQUIRED token that stays unresolved marks the request
 * `blocked` (the page context it depends on isn't set yet — callers skip the
 * fetch instead of sending a literal `@workspace.…`).
 *
 * @param {{url: string, method?: string, params?: object}} config The endpointSource block.
 * @param {{objectId?: (string|number), object?: object, workspace?: object, config?: object, range?: object}} [ctx] The token context.
 * @return {{url: string, method: ('GET'|'POST'), params: object, blocked: boolean, responsePath: string}} The resolved request.
 */
export function resolveEndpointRequest(config, ctx) {
	const cfg = config || {}
	const url = interpolateUrlTokens(cfg.url || '', ctx)
	const resolved = resolveFilterTokens(cfg.params || {}, ctx)
	const params = dropOptionalUnresolved(resolved)
	const method = String(cfg.method || 'GET').toUpperCase() === 'POST' ? 'POST' : 'GET'
	const responsePath = resolveResponsePath(cfg.responsePath, ctx)
	const blocked = hasUnresolvedTokens(params) || hasEmptyPathSegment(cfg.url || '', url) || responsePath === null
	return { url, method, params, blocked, responsePath: responsePath || '' }
}

/**
 * Resolve the tokens in a `responsePath` (`phaseDays.@workspace.measure`), so a
 * page control can choose which part of one response a widget reads. Null when
 * a token resolved to nothing and left an empty path segment: the read waits
 * instead of plucking the wrong part.
 *
 * @param {string|undefined} path The configured path.
 * @param {object} [ctx] The token context.
 * @return {string|null} The resolved path, '' for none, null when blocked.
 */
function resolveResponsePath(path, ctx) {
	if (typeof path !== 'string' || path === '') {
		return ''
	}
	if (path.indexOf('@') === -1) {
		return path
	}
	const resolved = interpolateUrlTokens(path, ctx)
	return resolved.split('.').some((segment) => segment === '') ? null : resolved
}

/**
 * Whether interpolation left an EMPTY PATH SEGMENT in a URL that had tokens.
 *
 * An unresolved token collapses to `''` so a literal `@object.caseType` never
 * hits the wire. In a query value that is harmless. In a PATH it silently
 * builds a different URL: `…/milestones/progress/@object.caseType` becomes
 * `…/milestones/progress/`, which is a route that does not exist.
 *
 * Measured on dossiq: a KPI tile bound to the loaded record fired that 404 on
 * every case-detail load, then re-fired correctly once the record arrived. The
 * tile showed the same value throughout, because the widget's zero and a failed
 * fetch render identically — so nothing looked wrong and the 404 simply became
 * background noise in the console.
 *
 * Only PATH segments are judged, and only when the raw URL actually carried a
 * token: an empty query value stays a caller's business, and a URL with no
 * tokens is never blocked by this.
 *
 * @param {string} rawUrl The URL before interpolation.
 * @param {string} resolvedUrl The URL after interpolation.
 * @return {boolean} true when a token collapsed into an empty path segment.
 */
function hasEmptyPathSegment(rawUrl, resolvedUrl) {
	if (typeof rawUrl !== 'string' || rawUrl.indexOf('@') === -1) {
		return false
	}
	const path = String(resolvedUrl).split('?')[0].split('#')[0]
	// A trailing slash on a URL that HAD no trailing slash before interpolation,
	// or any `//` inside the path, is a segment that resolved to nothing.
	const rawPath = rawUrl.split('?')[0].split('#')[0]
	if (path.includes('//') && !rawPath.includes('//')) {
		return true
	}
	return path.length > 1 && path.endsWith('/') && !rawPath.endsWith('/')
}

/**
 * Stable cache key for a resolved endpoint request. One entry per
 * `(method, url, resolved params)` — the params carry the resolved period /
 * date window, so a period switch is a different key (per-period caching).
 *
 * @param {{url: string, method: string, params: object}} request The resolved request.
 * @return {string} The cache key.
 */
export function endpointCacheKey(request) {
	return `${request.method} ${request.url} ${JSON.stringify(request.params || {})}`
}

/**
 * Drop every cached endpoint response (and any in-flight dedup entry).
 * Tests and page-level refresh flows use this to force fresh data.
 *
 * @return {void}
 */
export function invalidateEndpointSourceCache() {
	responseCache.clear()
	pollReads.clear()
}

/**
 * Remember a GET answer another reader just received, as if this cache had read it.
 *
 * A `visibleWhen` endpoint condition reads its url before the widget it gates
 * mounts, and a widget whose `endpointSource` names the same url then read it
 * again (pipelinq My work: `my-work/team` twice per load). The condition's
 * answer is handed here when it arrives, so the widget's first read is served
 * from it. It never replaces an entry: a read in flight or a cached answer
 * stays as it is.
 *
 * @param {string} url The app-relative url, as the endpointSource writes it (tokens resolved, no params).
 * @param {unknown} body The parsed JSON answer.
 * @return {void}
 * @spec openspec/specs/visible-when-reads/spec.md#requirement-a-condition-read-serves-the-same-endpoint-source-read
 */
export function rememberEndpointResponse(url, body) {
	if (typeof url !== 'string' || url === '') {
		return
	}
	const key = endpointCacheKey({ method: 'GET', url, params: {} })
	const entry = responseCache.get(key)
	if (entry && (entry.pending || (Date.now() - entry.timestamp) < ENDPOINT_SOURCE_TTL_MS)) {
		return
	}
	responseCache.set(key, { promise: Promise.resolve(body), timestamp: Date.now(), refresh: null, pending: false })
}

/**
 * The endpoint-source GET of a url without params that is still running, if any.
 *
 * A `visibleWhen` endpoint condition joins it instead of sending its own GET
 * (OpenRegister's archival page: a banner's condition and three record lists
 * name one overview url, and the condition read it a second time).
 *
 * @param {string} url The app-relative url, as the endpointSource writes it (tokens resolved, no params).
 * @return {Promise<unknown>|null} The running read's body, or null.
 * @spec openspec/specs/visible-when-reads/spec.md#requirement-a-condition-read-and-an-endpoint-source-read-of-one-url-share-one-get-while-it-runs
 */
export function pendingEndpointRead(url) {
	if (typeof url !== 'string' || url === '') {
		return null
	}
	const entry = responseCache.get(endpointCacheKey({ method: 'GET', url, params: {} }))
	return entry && entry.pending ? entry.promise : null
}

/**
 * Hand a condition's GET of a url to this cache while it is still running.
 *
 * An endpoint-source GET of the same url without params that starts before it
 * settles joins it, and once it answers it serves that read like
 * {@link rememberEndpointResponse}. It never replaces an entry: a read in
 * flight or a cached answer stays as it is. A refused read is dropped.
 *
 * @param {string} url The app-relative url, as the endpointSource writes it (tokens resolved, no params).
 * @param {Promise<unknown>} read The running read, resolving to the parsed JSON answer.
 * @return {void}
 * @spec openspec/specs/visible-when-reads/spec.md#requirement-a-condition-read-and-an-endpoint-source-read-of-one-url-share-one-get-while-it-runs
 */
export function shareEndpointRead(url, read) {
	if (typeof url !== 'string' || url === '' || !read || typeof read.then !== 'function') {
		return
	}
	const key = endpointCacheKey({ method: 'GET', url, params: {} })
	const entry = responseCache.get(key)
	if (entry && (entry.pending || (Date.now() - entry.timestamp) < ENDPOINT_SOURCE_TTL_MS)) {
		return
	}
	const current = { promise: read, timestamp: Date.now(), refresh: null, pending: true }
	responseCache.set(key, current)
	read.then(() => {
		current.pending = false
	}, () => {
		if (responseCache.get(key) === current) {
			responseCache.delete(key)
		}
	})
}

/**
 * Fetch the shared response body for a resolved request, deduping concurrent
 * identical requests and caching for {@link ENDPOINT_SOURCE_TTL_MS}. An
 * errored fetch drops its cache entry so the next call retries.
 *
 * A forced call that carries a `refresh` token joins an in-flight request of
 * the same refresh, so the widgets of one page refresh that share a request
 * send it once. A later refresh (say, one emitted after a save) never joins an
 * earlier one's request, which may predate the write.
 *
 * A `fresh` call joins any request still in flight but never serves a settled
 * cache entry: concurrent callers share one request, and none reads a stale one.
 *
 * @param {{url: string, method: string, params: object}} request The resolved request.
 * @param {{force?: boolean, refresh?: object, fresh?: boolean}} [opts] `force: true` bypasses (and replaces) the cache entry; `refresh` is the refresh event's payload object, one per emit; `fresh: true` only joins in-flight requests.
 * @return {Promise<unknown>} The raw response body (`res.data`).
 */
export async function fetchSharedResponse(request, opts) {
	const key = endpointCacheKey(request)
	const now = Date.now()
	const force = Boolean(opts && opts.force)
	const fresh = Boolean(opts && opts.fresh)
	const refresh = (force && opts.refresh) || null
	const entry = responseCache.get(key)
	if (entry && refresh && entry.refresh === refresh && entry.pending) {
		return entry.promise
	}
	if (entry && fresh && !force && entry.pending) {
		return entry.promise
	}
	if (entry && !force && !fresh && (now - entry.timestamp) < ENDPOINT_SOURCE_TTL_MS) {
		return entry.promise
	}
	const promise = (async () => {
		const [{ default: axios }, { generateUrl }] = await Promise.all([
			import('@nextcloud/axios'),
			import('@nextcloud/router'),
		])
		// Leave absolute URLs (http/https) untouched; route app-relative
		// paths through generateUrl so they resolve under the NC base.
		const url = /^https?:\/\//i.test(request.url) ? request.url : generateUrl(request.url)
		const res = request.method === 'POST'
			? await axios.post(url, request.params || {})
			: await axios.get(url, { params: request.params || {} })
		return res && res.data
	})().catch((err) => {
		if (responseCache.get(key)?.promise === promise) {
			responseCache.delete(key)
		}
		throw err
	}).finally(() => {
		const current = responseCache.get(key)
		if (current?.promise === promise) {
			current.pending = false
			current.refresh = null
		}
	})
	responseCache.set(key, { promise, timestamp: now, refresh, pending: true })
	return promise
}

/**
 * One-shot cached fetch of an `endpointSource`: resolve tokens, share the
 * request, pluck `responsePath`. Returns `null` when the config is unusable
 * (no url) or the request is blocked on an unresolved REQUIRED token, and
 * `null` when the plucked payload is `undefined`.
 *
 * Use this from an imperative fetch flow (Options-API widgets); use
 * {@link useEndpointSource} for the fully reactive form.
 *
 * @param {{url: string, method?: string, params?: object, responsePath?: string}} config The endpointSource block.
 * @param {{objectId?: (string|number), object?: object, workspace?: object, config?: object, range?: object}} [ctx] The token context.
 * @param {{force?: boolean, onBody?: (body: unknown) => void}} [opts] `force: true` bypasses the shared cache; `onBody` receives the whole response body before `responsePath` is plucked (a `stopWhen` reads it).
 * @return {Promise<unknown>} The plucked payload (or null).
 */
export async function fetchEndpointSource(config, ctx, opts) {
	if (!config || !config.url) {
		return null
	}
	const request = resolveEndpointRequest(config, ctx)
	if (request.blocked) {
		return null
	}
	const body = await fetchSharedResponse(request, opts)
	if (opts && typeof opts.onBody === 'function') {
		opts.onBody(body)
	}
	const payload = getByPath(body, request.responsePath)
	return payload === undefined ? null : payload
}

/**
 * The sentence a failed endpoint read is shown with: the server's own
 * `message` (a refusal says why), else the transport error's message.
 *
 * @param {unknown} err The rejected request's error.
 * @return {string} The message, 'error' when nothing says more.
 */
export function endpointErrorMessage(err) {
	return endpointServerMessage(err) || (err && err.message) || 'error'
}

/**
 * The server's own `message` in a failed endpoint read's answer.
 *
 * @param {unknown} err The rejected request's error.
 * @return {string} The message, '' when the server sent none.
 */
export function endpointServerMessage(err) {
	const serverMessage = err?.response?.data?.message
	return typeof serverMessage === 'string' && serverMessage.trim() !== '' ? serverMessage : ''
}

/**
 * Whether a failed endpoint read was a refusal (401 or 403) rather than a
 * failure, so a widget can say the reader may not see it instead of "error".
 *
 * @param {unknown} err The rejected request's error.
 * @return {boolean} True for a 401 or 403 answer.
 */
export function isEndpointRefusal(err) {
	const status = err?.response?.status
	return status === 401 || status === 403
}

/**
 * Whether a response body says it is short: a top-level `truncated: true`,
 * which an endpoint sends when it stopped reading at a limit.
 *
 * @param {unknown} body The raw response body.
 * @return {boolean} True when the body declares itself truncated.
 */
export function isTruncatedBody(body) {
	return Boolean(body && typeof body === 'object' && body.truncated === true)
}

/**
 * Unwrap a value that may be a plain value, a ref, or a getter function.
 *
 * @param {unknown} v The wrapped value.
 * @return {unknown} The unwrapped value.
 */
function read(v) {
	return typeof v === 'function' ? v() : unref(v)
}

/**
 * Whether a `refreshInterval` poll of a resolved request must read past the
 * shared cache. One widget per source and round reads fresh and records the
 * moment; the others that poll less than half an interval later take its answer.
 *
 * @param {{url: string, method: string, params: object}} request The resolved request.
 * @param {number} seconds The poll interval in seconds.
 * @return {boolean} True when this caller should force a fresh read.
 */
export function claimPollRound(request, seconds) {
	const key = endpointCacheKey(request)
	const last = pollReads.get(key)
	const shared = last !== undefined && Date.now() - last < (seconds * 1000) / 2
	if (!shared) {
		pollReads.set(key, Date.now())
	}
	return !shared
}

/**
 * Whether a `stopWhen` condition holds for a response body.
 *
 * @param {{path: string, op?: string, value?: unknown}} cond Condition read against the whole body.
 * @param {unknown} answer The response body.
 * @return {boolean} True when polling should stop.
 */
export function endpointStopWhenHolds(cond, answer) {
	if (!cond || typeof cond.path !== 'string') {
		return false
	}
	const actual = getByPath(answer, cond.path)
	switch (cond.op || 'eq') {
		case 'ne': return actual !== cond.value
		case 'in': return Array.isArray(cond.value) && cond.value.includes(actual)
		case 'notEmpty': return actual !== undefined && actual !== null && actual !== ''
		default: return actual === cond.value
	}
}

/**
 * Reactive endpoint data binding.
 *
 * Resolves the `endpointSource` block into reactive
 * `{ data, body, loading, error, refused, refusal, truncated, refetch }`. `body` is the
 * whole response before `responsePath`, so a widget can read a label the
 * endpoint sends beside its rows. `error` carries the
 * server's `message` when it sent one, `refused` is true when the read was
 * answered 401/403, and `truncated` mirrors a top-level `truncated: true` in
 * the response body. A source with `loadOn: 'request'` reads nothing until
 * `request()` is called (`awaitingRequest` is true until then, and again
 * whenever the request changes), for an endpoint whose every read is
 * recorded, so a plain visit records nothing. The request signature (url + resolved
 * params + method) is watched, so a change in the page-level workspace
 * context (the dashboard date-range pills publishing `dateFrom` / `dateTo` /
 * `datePreset`, a page filter publishing `period`, …) re-resolves the tokens
 * and refetches automatically. When the config is `null` / has no `url` the
 * composable never queries and `data.value` stays `null`.
 *
 * Refresh wiring (library event-bus):
 *  - `cn:page:refresh` → force-refetch past the shared cache.
 *  - `cn:widget:refresh` with a payload `widgetId` matching the non-empty
 *    `widgetId` option → force-refetch.
 *  - a bump of the optional reactive `refreshKey` → force-refetch (escape
 *    hatch for app-local refresh signals the library cannot observe).
 *
 * @param {object|import('vue').Ref<object>|(() => object)} source The endpointSource block (object, ref, or getter).
 * @param {object} [options] Options.
 * @param {object|import('vue').Ref<object>|(() => object)} [options.ctx] Token context `{ objectId?, object?, workspace?, config? }` (object, ref, or getter).
 * @param {string|import('vue').Ref<string>|(() => string)} [options.widgetId] Widget id matched against `cn:widget:refresh` payloads (empty disables widget-scoped refresh).
 * @param {import('vue').Ref<unknown>|(() => unknown)} [options.refreshKey] Reactive value (ref or getter) whose changes force a refetch.
 * @return {{data: import('vue').Ref<unknown>, body: import('vue').Ref<unknown>, awaitingRequest: import('vue').Ref<boolean>, request: () => Promise<void>, loading: import('vue').Ref<boolean>, error: import('vue').Ref<string>, refused: import('vue').Ref<boolean>, refusal: import('vue').Ref<string>, truncated: import('vue').Ref<boolean>, blocked: import('vue').Ref<boolean>, refetch: (force?: boolean) => Promise<void>}} Reactive state + a `refetch(force = true)` trigger. `blocked` is true when the last read was NOT ATTEMPTED because a required token is unset — distinct from loading, and the only way to tell "nothing asked" from "asked, still waiting".
 */
export function useEndpointSource(source, options) {
	const opts = options || {}
	const data = ref(null)
	const loading = ref(false)
	const error = ref('')
	const refused = ref(false)
	// The server's sentence for a refusal, '' when it sent none or the read was not refused.
	const refusal = ref('')
	const truncated = ref(false)
	const body = ref(null)
	// `loadOn: 'request'`: nothing is read until request() is called, and a
	// changed request (another period, say) waits for the next request().
	const awaitingRequest = ref(false)
	const onRequest = () => {
		const cfg = read(source)
		return Boolean(cfg && cfg.url && cfg.loadOn === 'request')
	}
	// Whether the last read was not attempted because a required token is
	// unset. The three refs above cannot express it: a blocked read looks
	// exactly like the instant before the first request.
	const blocked = ref(false)
	// Monotonic fetch id so a stale (slower) response never overwrites a
	// newer one after the request signature changed.
	let fetchSeq = 0

	const readCtx = () => read(opts.ctx) || {}

	/**
	 * Stable request signature: null when there is nothing to fetch,
	 * otherwise the resolved url/params/method + responsePath (+ blocked
	 * flag so un-blocking triggers the fetch).
	 */
	const requestKey = computed(() => {
		const cfg = read(source)
		if (!cfg || !cfg.url) {
			return null
		}
		const request = resolveEndpointRequest(cfg, readCtx())
		return JSON.stringify({
			u: request.url,
			m: request.method,
			p: request.params,
			r: request.responsePath,
			b: request.blocked,
		})
	})

	/**
	 * Run (or re-run) the fetch for the current config.
	 *
	 * @param {boolean} [force] Bypass the shared cache (refresh semantics).
	 * @param {object} [refresh] The refresh event's payload, shared by its widgets.
	 * @return {Promise<boolean|undefined>} `true` when the read answered, `false`
	 *   when it failed, `undefined` when there was nothing to read or a newer
	 *   read took over. A page refresh (`autoRefresh`) reads this through
	 *   `waitUntil` to tell a failing page from a quiet one.
	 * @spec openspec/specs/dashboard-page/spec.md#requirement-a-dashboard-says-when-its-data-may-be-outdated
	 */
	async function load(force, refresh) {
		const cfg = read(source)
		const seq = ++fetchSeq
		refused.value = false
		refusal.value = ''
		truncated.value = false
		if (!cfg || !cfg.url) {
			body.value = null
			data.value = null
			error.value = ''
			loading.value = false
			blocked.value = false
			return
		}
		const request = resolveEndpointRequest(cfg, readCtx())
		if (request.blocked) {
			// A required context token is unset — wait, don't error.
			data.value = null
			body.value = null
			error.value = ''
			loading.value = false
			blocked.value = true
			return
		}
		blocked.value = false
		const startedAt = Date.now()
		loading.value = true
		error.value = ''
		try {
			const answer = await fetchSharedResponse(request, { force: force === true, refresh })
			if (seq !== fetchSeq) {
				return
			}
			const payload = getByPath(answer, request.responsePath)
			data.value = payload === undefined ? null : payload
			body.value = answer === undefined ? null : answer
			truncated.value = isTruncatedBody(answer)
			return true
		} catch (e) {
			if (seq !== fetchSeq) {
				return
			}
			error.value = endpointErrorMessage(e)
			refused.value = isEndpointRefusal(e)
			refusal.value = refused.value ? endpointServerMessage(e) : ''
			data.value = null
			body.value = null
			return false
		} finally {
			if (seq === fetchSeq) {
				// Forced refetches hold `loading` to MIN_FORCED_LOADING_MS so
				// the refresh is perceivable even against a fast endpoint; a
				// newer run owns the flag once fetchSeq moves on.
				const hold = force === true ? MIN_FORCED_LOADING_MS - (Date.now() - startedAt) : 0
				if (hold > 0) {
					setTimeout(() => {
						if (seq === fetchSeq) {
							loading.value = false
						}
					}, hold)
				} else {
					loading.value = false
				}
			}
		}
	}

	/**
	 * Public refetch trigger. Force (cache-bypassing) by default — that is
	 * what every refresh affordance wants; pass `false` to allow a cache hit.
	 *
	 * @param {boolean} [force] Bypass the shared cache (default true).
	 * @return {Promise<void>}
	 */
	const refetch = (force = true) => (awaitingRequest.value ? Promise.resolve() : load(force))

	/**
	 * Read now, for a `loadOn: 'request'` source: the reader asked. Always a
	 * fresh read, since each request is one the server may record.
	 *
	 * @return {Promise<void>}
	 */
	const request = () => {
		if (resolveEndpointRequest(read(source), readCtx()).blocked) {
			blocked.value = true
			return Promise.resolve()
		}
		awaitingRequest.value = false
		return load(true)
	}

	watch(requestKey, () => {
		if (onRequest()) {
			// Drop the last answer and any read in flight: it answered another request.
			fetchSeq++
			data.value = null
			body.value = null
			error.value = ''
			refused.value = false
			refusal.value = ''
			truncated.value = false
			loading.value = false
			awaitingRequest.value = true
			blocked.value = resolveEndpointRequest(read(source), readCtx()).blocked
			return
		}
		awaitingRequest.value = false
		load(false)
	}, { immediate: true })

	if (opts.refreshKey !== undefined) {
		watch(() => read(opts.refreshKey), () => {
			if (!awaitingRequest.value) {
				load(true)
			}
		})
	}

	// `waitUntil` lets the menu that sent the refresh spin until this fetch lands.
	const onPageRefresh = (payload) => {
		if (awaitingRequest.value) {
			return
		}
		const done = load(true, payload)
		payload?.waitUntil?.(done)
	}
	const onWidgetRefresh = (payload) => {
		const id = read(opts.widgetId)
		if (!id) {
			return
		}
		if (!payload || payload.widgetId !== id || awaitingRequest.value) {
			return
		}
		const done = load(true, payload)
		payload.waitUntil?.(done)
	}
	subscribe(PAGE_REFRESH_CHANNEL, onPageRefresh)
	subscribe(WIDGET_REFRESH_CHANNEL, onWidgetRefresh)

	// `refreshInterval` (seconds) re-reads the source on a timer; `stopWhen`
	// ({ path, op?, value? }, read against the whole response body) ends the
	// polling for good once it holds, so a finished job stops being asked.
	let pollTimer = null
	let pollStopped = false
	const stopPolling = () => {
		if (pollTimer !== null) {
			clearInterval(pollTimer)
			pollTimer = null
		}
	}
	const startPolling = () => {
		stopPolling()
		const cfg = read(source)
		const seconds = Number(cfg && cfg.refreshInterval)
		if (pollStopped || !cfg || !cfg.url || !(seconds > 0)) {
			return
		}
		pollTimer = setInterval(() => {
			if (awaitingRequest.value || loading.value) {
				return
			}
			// One forced read per source per round: a widget whose source was
			// polled less than half an interval ago reads that answer.
			const current = read(source)
			const key = current && current.url ? endpointCacheKey(resolveEndpointRequest(current, readCtx())) : null
			const last = key !== null ? pollReads.get(key) : undefined
			const shared = last !== undefined && Date.now() - last < (seconds * 1000) / 2
			if (key !== null && !shared) {
				pollReads.set(key, Date.now())
			}
			load(!shared)
		}, seconds * 1000)
	}
	watch(body, (answer) => {
		const cfg = read(source)
		if (cfg && cfg.stopWhen && answer !== null && endpointStopWhenHolds(cfg.stopWhen, answer)) {
			pollStopped = true
			stopPolling()
		}
	})
	watch(requestKey, () => {
		pollStopped = false
		startPolling()
	}, { immediate: true })
	if (getCurrentScope()) {
		onScopeDispose(() => {
			stopPolling()
			unsubscribe(PAGE_REFRESH_CHANNEL, onPageRefresh)
			unsubscribe(WIDGET_REFRESH_CHANNEL, onWidgetRefresh)
		})
	}

	return { data, body, loading, error, refused, refusal, truncated, blocked, awaitingRequest, request, refetch }
}
