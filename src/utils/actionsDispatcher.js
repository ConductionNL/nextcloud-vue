/**
 * SPDX-FileCopyrightText: 2024 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * actionsDispatcher — unified action dispatcher for v2 manifest actions.
 *
 * Dispatches an action object against a context. All dispatch types are
 * handled without throwing — errors surface as console.warn calls.
 * Types: handler | open-modal | open-page | navigate | object-op (the
 * declarative OpenRegister mutation verb added by ADR-049 — dispatched
 * via the shared object store, intent-only, RBAC stays server-side) |
 * patch (shorthand for object-op `op: "patch"`: `set` is the values) |
 * export (opens the shared CnMassExportDialog export launcher configured
 * via the action's `entities[]` / `formats[]` — Wave 1 of
 * nextcloud-vue#91; the host page provides `context.openExport`) |
 * open-form (Wave 3 — schema-driven create dialog; the rendering host
 * provides `context.openForm`) | refresh (Wave 3 — bumps the page-level
 * refresh signal on the `cn:page:refresh` event-bus channel) | api-call
 * (Wave 3 — POST/PUT a configured app endpoint with success/error toasts
 * and an automatic page refresh; any `confirm` on the action is INTENT
 * consumed by the rendering surface BEFORE dispatch, like object-op) |
 * agent (run a governed hermiq agent against the page object via
 * POST /apps/hermiq/api/agents/{agent}/run-on-object — hermiq#41; a
 * first-class companion to api-call that resolves the register/schema/
 * objectId context for the author and fail-closes when hermiq is absent) |
 * run-node (manifest-run-node-action — invoke ONE OpenRegister flow node
 * directly against a subject object via
 * POST /api/flows/{flowId}/nodes/{nodeId}/run; the rendering surface
 * provides context.openRunNode, mirroring open-form, and resolves the
 * node's own declared config form before opening a dialog — see or-flow-run-node).
 *
 * `api-call`'s request body prefers `payload` (DEEP @-token resolution at
 * any nesting depth — object/array, e.g. a Filinq-style
 * `{ dataRefs: [{ id: '@objectId' }] }` body) over the legacy `params`
 * (shallow, one-level filter-map resolution, kept for back-compat). Set
 * `download: true` to request a binary blob response and trigger a
 * browser file download instead of a JSON toast+refresh cycle (filename:
 * `Content-Disposition` header, else the token-resolved `filename`, else
 * `'download.pdf'`; no auto-refresh unless `refresh: true` is explicit).
 *
 * `toggle` (Wave 3) is deliberately NOT dispatchable: a toggle is a
 * stateful two-way control (GET state on mount, write on click) rendered
 * by the header-actions surface (CnActionButtons); dispatching it here
 * warns and no-ops.
 *
 * Spec: REQ-MVR-011 (manifest-v2-renderer) — unified actions dispatcher
 * / ADR-036 Decision 7 / ADR-049 Decision 2 / #91 Wave 3
 */

import { emit } from '@nextcloud/event-bus'
import { translate as t } from '@nextcloud/l10n'
import { parseDispositionFilename, triggerBlobDownload } from '../components/CnIndexPage/selfModeIO.js'
import { interpolateUrlTokens } from '../composables/useEndpointSource.js'
import { routeHref } from './actionLink.js'
import { actionNeedsResolve, resolveActionRecord } from './actionResolve.js'
import { resolveModalEntry } from './builtInModals.js'
import { noticeFromOutcome } from './cardNotices.js'
import { readPath } from './readPath.js'
import {
	dropOptionalUnresolved,
	dropOptionalUnresolvedDeep,
	hasUnresolvedDeepTokens,
	hasUnresolvedTokens,
	resolveDeepTokens,
	resolveFilterTokens,
} from './resolveFilterTokens.js'
import { schemaRefSlug } from './schemaRefSlug.js'

/** Event-bus channel the page-level Refresh signal broadcasts on (Wave 2). */
const PAGE_REFRESH_CHANNEL = 'cn:page:refresh'

/**
 * Where a macro run says the person goes next (`next`: `next` or `list`;
 * `stay` is not published). A detail page steps to the next record on it.
 *
 * @type {string}
 */
export const OBJECT_ACTION_NEXT_CHANNEL = 'cn:object-action:next'

/**
 * Show a call's outcome in the card it was run from when the answer asks for
 * a notice (`notice` in the body, or `noticeInline` on the action) and the
 * surface passed `context.showNotice`; otherwise toast it as before.
 *
 * @param {object} action The dispatched action.
 * @param {object} context The dispatch context.
 * @param {{ok: boolean, data?: unknown, error?: unknown, text: string}} outcome The call outcome and its toast text.
 * @param {object} dialogs The `@nextcloud/dialogs` module.
 * @spec openspec/specs/card-state-notices/spec.md#requirement-an-action-answer-becomes-a-notice-in-its-card
 */
function reportOutcome(action, context, outcome, dialogs) {
	// A bulk run reports one total for all its calls, not one toast each.
	if (context && context.quiet === true) {
		return
	}
	const text = outcome.text
	if (context && typeof context.showNotice === 'function') {
		const notice = noticeFromOutcome(action, outcome, outcome.ok ? { successText: text } : { errorText: text })
		if (notice) {
			context.showNotice(notice)
			return
		}
	}
	const toast = outcome.ok ? dialogs.showSuccess : dialogs.showError
	if (typeof toast === 'function') {
		toast(text)
	}
}

/**
 * Whether a `navigate` target leaves the app: it is `http(s)://`,
 * protocol-relative (`//`), or a `mailto:` / `tel:` / `geo:` link. Anything else is an
 * in-app path for the router.
 *
 * vue-router happily accepts an absolute URL as a PATH — `router.push` on
 * `https://youtu.be/x?v=1` matches no route and lands on the fallback with the
 * query carried over, which reads as the app ignoring the link.
 *
 * An allowlist, not a generic `<scheme>://` match: manifests are
 * admin-editable app-wide config, and an external target renders into an
 * anchor `href` and a dispatcher `window.open` — a generic scheme match would
 * accept `javascript://` too.
 *
 * @param {unknown} target The action target to test.
 * @return {boolean} True when the target is external.
 */
export function isExternalActionTarget(target) {
	if (typeof target !== 'string') {
		return false
	}
	return /^\/\//.test(target) || /^(https?|mailto|tel|geo):/i.test(target)
}

/**
 * Whether a `navigate` target is a page of this instance outside the app's
 * router: a path under `/index.php/` (another app's page, a download
 * endpoint). It is loaded, not routed, in the same tab.
 *
 * @param {unknown} target The resolved target.
 * @return {boolean} True for a `/index.php/...` path.
 * @spec openspec/specs/actions/spec.md
 */
export function isInstancePageTarget(target) {
	return typeof target === 'string' && target.startsWith('/index.php/')
}

/**
 * Resolve the object-store type slug for a widget `source` register/schema
 * pair. Reuses an already-registered type whose config matches (so an app's
 * own caches stay coherent); otherwise registers a deterministic
 * `<register>/<schema>` slug on the fly.
 *
 * `source.schema` is routed through {@link schemaRefSlug} before it ever
 * reaches the store or the objects API: a caller that passes a `$ref`
 * schema TITLE (`ReportPeriod`) rather than its slug (`report-period`)
 * would otherwise register — and fetch — a 404 (defect 7, learniq round
 * 1). Idempotent for a caller that already passes a correct slug.
 *
 * A caller that already holds the schema SLUG (not a `$ref` title) passes
 * `{ exactSchema: true }`: the slug is then used exactly as given. Kebab-casing
 * a real camelCase slug (`productCategory` -> `product-category`) asks the
 * objects API for a schema that does not exist and 404s (pipelinq review,
 * round two).
 *
 * @spec openspec/specs/schema-utilities/spec.md
 *
 * A title is not always registered under its kebab form: learniq holds
 * `LearniqSettings` and `SubjectTeacherAssignment` as written. So a type
 * registered here for a value the kebab rule CHANGED also carries the value
 * as written as its `schemaFallback`, and the store retries with it once
 * when the kebab form answers 404 (keeping it from then on). The kebab form
 * is still tried first, so a schema registered under it costs nothing.
 *
 * @spec openspec/specs/zuiddrecht-pixel-gaps-2/spec.md#requirement-a-schema-title-falls-back-to-its-written-form
 * @param {object} store The object store instance (useObjectStore shape).
 * @param {{register: (string|number), schema: (string|number)}} source The widget source.
 * @param {{exactSchema: (boolean|undefined)}} [options] `exactSchema: true` skips the title-to-slug step.
 * @return {string} The type slug to use for store CRUD calls.
 */
export function resolveObjectOpType(store, source, options = {}) {
	const register = String(source.register)
	const schema = options.exactSchema === true ? String(source.schema) : String(schemaRefSlug(source.schema))
	const written = typeof source.schema === 'string'
		? source.schema.substring(source.schema.lastIndexOf('/') + 1)
		: ''
	const registry = store.objectTypeRegistry || {}
	for (const [slug, config] of Object.entries(registry)) {
		if (!config) {
			continue
		}
		if ((String(config.register) === register && String(config.schema) === schema)
			|| (config.registerSlug === register && config.schemaSlug === schema)) {
			return slug
		}
	}
	const slug = `${register}/${schema}`
	if (!registry[slug]) {
		store.registerObjectType(slug, schema, register)
		if (written !== '' && written !== schema && typeof store.setSchemaFallback === 'function') {
			store.setSchemaFallback(slug, written)
		}
	}
	return slug
}

/**
 * Extract an OpenRegister object's id from a row (top-level `id` wins,
 * `@self.id` metadata fallback).
 *
 * @param {object} row The row object.
 * @return {string|number|null} The object id, or null when absent.
 */
function rowObjectId(row) {
	if (!row || typeof row !== 'object') {
		return null
	}
	if (row.id !== undefined && row.id !== null) {
		return row.id
	}
	const self = row['@self']
	if (self && typeof self === 'object' && self.id !== undefined && self.id !== null) {
		return self.id
	}
	return null
}

/**
 * Extract a saved OpenRegister object's id for a post-save deep-link:
 * top-level `id`, then `uuid`, then the `@self.id` metadata fallback.
 *
 * @param {object} saved The saved record returned by the object store.
 * @return {string|number|null} The object id, or null when absent.
 */
export function savedObjectId(saved) {
	if (!saved || typeof saved !== 'object') {
		return null
	}
	if (saved.id !== undefined && saved.id !== null) {
		return saved.id
	}
	if (saved.uuid !== undefined && saved.uuid !== null) {
		return saved.uuid
	}
	const self = saved['@self']
	if (self && typeof self === 'object' && self.id !== undefined && self.id !== null) {
		return self.id
	}
	return null
}

/**
 * Resolve a manifest-named FUNCTION out of the v2 registry, falling back to the
 * legacy customComponents map.
 *
 * A manifest names a behaviour the same way it names a component — by string —
 * so every surface that dispatches one (`actions[].handler`,
 * `bulkActions[].handler`, `headerActions[].handler`, `config.createOverride`)
 * has to agree on where that string is looked up and what counts as a match.
 * Recognised shapes, in order:
 *   1. a registry entry exposing the function as `.handler` / `.fn` (the
 *      `kind: 'handler'` and `kind: 'create-override'` entries),
 *   2. a directly function-valued registry entry,
 *   3. a function-valued legacy `customComponents` entry.
 *
 * The legacy map stays last so an app that has not migrated is unchanged, and
 * so an app mid-migration can move its handlers over one at a time.
 *
 * @param {string} name The registered handler name.
 * @param {object} registry The v2 component registry.
 * @param {object} customComponents The legacy customComponents map.
 * @return {?((scope?: object) => unknown)} The handler, or null when nothing of that name is a function.
 */
export function resolveRegisteredHandler(name, registry, customComponents) {
	if (typeof name !== 'string' || name === '') {
		return null
	}
	const entry = (registry || {})[name]
	if (typeof entry === 'function') {
		return entry
	}
	if (entry && typeof entry === 'object') {
		if (typeof entry.handler === 'function') {
			return entry.handler
		}
		if (typeof entry.fn === 'function') {
			return entry.fn
		}
	}
	const legacy = (customComponents || {})[name]
	return typeof legacy === 'function' ? legacy : null
}

/**
 * Resolve a named create-override handler out of the v2 registry (or the
 * legacy customComponents map) by value shape.
 *
 * A create-override is a plain async function that replaces the default
 * `objectStore.saveObject` persist path — needed whenever a schema requires a
 * field the create form cannot supply on its own (a server-minted foreign key,
 * say).
 *
 * Shared by CnPageRenderer (page-level `config.createOverride` → CnIndexPage's
 * prop) and CnActionButtons (per-action `createOverride` on an `open-form`), so
 * the two surfaces cannot drift on what counts as a valid handler.
 *
 * @param {string} name The registered handler name.
 * @param {object} registry The v2 component registry.
 * @param {object} customComponents The legacy customComponents map.
 * @return {?((props?: object) => Promise<unknown>)} The async create handler, or null when unresolved.
 */
export function resolveCreateOverrideHandler(name, registry, customComponents) {
	return resolveRegisteredHandler(name, registry, customComponents)
}

/**
 * Build the vue-router push location for an `open-form` action's
 * `onSuccessRoute`, merging the saved object's id into the route params so
 * the post-save navigation can deep-link to the created object's detail page
 * (#91).
 *
 * `onSuccessRoute` may be:
 *  - a STRING route NAME → `{ name, params: { id } }`. The saved id lands
 *    under the default `id` param; a route without an `:id` segment simply
 *    ignores the extra param, so a bare-name route keeps working unchanged
 *    (backward compatible).
 *  - an OBJECT `{ name, paramField?, objectParam? }` → the id is placed
 *    under `paramField` (default `id`), and — when `objectParam` is set —
 *    the whole saved object is passed under that param key too (so a
 *    `props: true` detail route can render the record without a refetch).
 *
 * The id is read via {@link savedObjectId} (`saved.id` → `saved.uuid` →
 * `saved['@self'].id`). Returns `null` when no route name is resolvable, so
 * the caller can skip the navigation.
 *
 * @param {(string|{name: string, paramField?: string, objectParam?: string, idField?: string})} onSuccessRoute The action's onSuccessRoute config.
 * @param {object} saved The saved OpenRegister object.
 * @return {{name: string, params: object}|null} The router push location, or null.
 */
export function buildOnSuccessRoute(onSuccessRoute, saved) {
	const spec = typeof onSuccessRoute === 'string'
		? { name: onSuccessRoute }
		: (onSuccessRoute && typeof onSuccessRoute === 'object' ? onSuccessRoute : null)
	if (!spec || typeof spec.name !== 'string' || spec.name === '') {
		return null
	}
	const params = {}
	const id = savedObjectId(saved)
	if (id !== null && id !== undefined) {
		params[spec.paramField || 'id'] = id
	}
	if (spec.objectParam && saved && typeof saved === 'object') {
		params[spec.objectParam] = saved
	}
	return { name: spec.name, params }
}

/**
 * The object an api-call's `onSuccessRoute` takes its route id from: with an
 * `idField` dot-path on the route, the answer's value at that path as `{ id }`
 * (a POST that makes a record answers that record's id under its own key);
 * without one, null, so the route keeps the current page's params.
 *
 * @param {(string|object)} onSuccessRoute The action's onSuccessRoute config.
 * @param {unknown} data The call's answer.
 * @return {{id: (string|number)}|null} The id source, or null.
 */
export function answerRouteSource(onSuccessRoute, data) {
	const field = onSuccessRoute && typeof onSuccessRoute === 'object' ? onSuccessRoute.idField : null
	if (typeof field !== 'string' || field === '' || !data || typeof data !== 'object') {
		return null
	}
	const value = field.split('.').reduce((obj, key) => (obj === null || obj === undefined ? obj : obj[key]), data)
	return (typeof value === 'string' && value !== '') || typeof value === 'number' ? { id: value } : null
}

/**
 * Run a manifest-authored toast message through the host translate function.
 *
 * `successMessage` / `errorMessage` are English source strings authored in the
 * manifest (ADR-007), so they need the SAME translator the rest of the page
 * chrome uses — the consumer's bound `t()`, handed to the dispatcher by the
 * rendering surface as `context.translate` (which itself comes from the
 * `cnTranslate` CnAppRoot provides).
 *
 * A pure pass-through: with no translator, no message, or a catalogue that
 * lacks the key, the message is returned byte-identical. Server-supplied
 * messages are data and are never routed through here.
 *
 * @param {unknown} message The manifest-authored message (may be undefined).
 * @param {object} context The dispatch context (`context.translate` optional).
 * @return {unknown} The translated message, or the input unchanged.
 */
function translateMessage(message, context) {
	const fn = context && context.translate
	if (!message || typeof fn !== 'function') {
		return message
	}
	return fn(message)
}

/**
 * Interpolate the `api-call` URL/filename token grammar inside a string:
 * the `{objectId}` BRACE convention (a literal placeholder some manifests
 * use for path templates, matching the OpenRegister credential-broker path
 * style) as well as the full `@objectId` / `@object.<field>` /
 * `@workspace.<key>` / `@config.<key>` grammar {@link interpolateUrlTokens}
 * already understands. Unresolved `@`-tokens and an unresolved
 * `{objectId}` both collapse to an empty string (never leak a literal
 * placeholder into a request URL or a downloaded filename).
 *
 * @param {string} str The raw string (an action's `url` or `filename`).
 * @param {{objectId?: (string|number), object?: object, workspace?: object, config?: object}} ctx Token context.
 * @return {string} The interpolated string.
 */
function interpolateActionString(str, ctx) {
	if (typeof str !== 'string') {
		return str
	}
	const withResolved = str.replace(/@resolved\.([A-Za-z0-9_.]+)/g, (_, path) => {
		const v = ctx.resolved ? readPath(ctx.resolved, path) : undefined
		return (v === undefined || v === null || typeof v === 'object') ? '' : String(v)
	})
	const braced = withResolved.replace(/\{objectId\}/g, () => {
		const id = ctx.objectId
		return (id === undefined || id === null) ? '' : String(id)
	})
	return interpolateUrlTokens(braced, ctx)
}

/**
 * Interpolate an action's `target` URL — the same grammar `url` runs.
 *
 * Exported because the rendering surface resolves a target BEFORE deciding
 * whether it is an external link, and that decision happens there rather than
 * in the dispatcher.
 *
 * @param {string} target The action's raw `target`.
 * @param {object} ctx Token context (`{ objectId?, object?, workspace?, config? }`).
 *
 * @return {string} The interpolated target.
 */
export function interpolateActionTarget(target, ctx) {
	return interpolateActionString(target || '', ctx || {})
}

// The tokens interpolateActionString resolves; a bare `@` or `{` is not one.
const ACTION_TARGET_TOKEN = /@(?:objectId|object\.|page\.|workspace\.|config\.|range\.|resolved\.)|\{objectId\}/

/**
 * Whether an action target carries a token that interpolation would resolve,
 * so it can only be known once the page context is. A `mailto:` address or a
 * URL with an `@handle` in it has none.
 *
 * @param {string} target The action's raw `target`.
 * @return {boolean}
 */
export function hasActionTargetTokens(target) {
	return typeof target === 'string' && ACTION_TARGET_TOKEN.test(target)
}

/**
 * The link an action renders as when its only job is to navigate to a target
 * known at render time: `navigate` (token-interpolated like the dispatcher)
 * and `open-page`. Anything else, a `confirm: true` action, or an in-app
 * target the router cannot resolve answers null and keeps dispatching.
 *
 * `to` is what a plain click hands the router (null for an external URL,
 * which the browser opens in a new tab like the dispatcher's `window.open`).
 * A page of the instance outside this app (`/index.php/...`, e.g. a download
 * endpoint) is not a route either: it answers its own path as `href`, `to`
 * null, `external` true and `pageLoad` true, so a surface renders a plain
 * link that loads the page in the same tab, as the dispatcher does. Through
 * the router it rendered as `/index.php/apps/<app>/index.php/...`.
 *
 * @param {object} action The manifest action.
 * @param {{router?: object, tokenCtx?: object}} [context] The dispatch context.
 * @return {{href: string, to: (string|object|null), external: boolean, pageLoad?: boolean}|null} The link, or null.
 * @spec openspec/specs/actions/spec.md
 */
export function actionLink(action, context = {}) {
	if (!action || typeof action !== 'object' || action.confirm) {
		return null
	}
	if (action.type === 'navigate') {
		const target = interpolateActionString(action.target || '', context.tokenCtx || {})
		if (!target) {
			return null
		}
		if (isExternalActionTarget(target)) {
			return { href: target, to: null, external: true }
		}
		if (isInstancePageTarget(target)) {
			return { href: target, to: null, external: true, pageLoad: true }
		}
		const href = routeHref(target, context.router)
		return href ? { href, to: target, external: false } : null
	}
	if (action.type === 'open-page') {
		if (typeof action.target !== 'string' || action.target.length === 0) {
			return null
		}
		const to = { name: action.target }
		const href = routeHref(to, context.router)
		return href ? { href, to, external: false } : null
	}
	return null
}

/**
 * Execute a Wave-3 `api-call` action: POST/PUT the configured app endpoint
 * (URL + body run the SAME @-token grammar endpoint sources use), toast the
 * outcome via @nextcloud/dialogs, then — unless `action.refresh` is `false`
 * (or, for a `download` action, unless `action.refresh` is explicitly
 * `true`) — bump the page-level refresh signal so every endpoint-bound
 * widget refetches. Confirm-gating is the RENDERING SURFACE's job (the
 * `confirm` field is intent, object-op precedent): this runs after any
 * confirmation already happened.
 *
 * The request body prefers `action.payload` (DEEP token resolution, any
 * nesting — {@link resolveDeepTokens}) over the legacy `action.params`
 * (shallow, one-level filter-map resolution — unchanged for back-compat).
 * A required token left unresolved anywhere in the body BLOCKS the call
 * (error toast) rather than sending a literal `@objectId` to the server.
 *
 * `action.download === true` requests the response as a binary blob
 * (`responseType: 'blob'`) and triggers a browser file download — the
 * filename comes from the response's `Content-Disposition` header, else
 * the token-resolved `action.filename`, else `'download.pdf'`.
 *
 * Never throws: a failed call resolves `{ ok: false, error }` after the
 * error toast (so a confirm dialog can await the outcome).
 *
 * @param {object} action The api-call action (`url`, `method?`, `payload?`,
 *   `params?`, `download?`, `filename?`, `successMessage?`, `errorMessage?`,
 *   `refresh?`).
 * @param {object} context Runtime context; `context.tokenCtx` is the token
 *   context (`{ objectId?, object?, workspace?, config? }`) the URL/body
 *   resolve against.
 * @return {Promise<{ok: boolean, data?: unknown, error?: unknown}>} The call outcome.
 * @spec openspec/specs/api-call-delete/spec.md#requirement-an-api-call-action-can-send-delete
 */
async function executeApiCall(action, context) {
	const tokenCtx = context.tokenCtx || {}
	const url = interpolateActionString(action.url || '', tokenCtx)

	const hasPayload = action.payload && typeof action.payload === 'object' && !Array.isArray(action.payload)
	const body = hasPayload
		? dropOptionalUnresolvedDeep(resolveDeepTokens(action.payload, tokenCtx))
		: dropOptionalUnresolved(resolveFilterTokens(action.params || {}, tokenCtx))
	const bodyBlocked = hasPayload ? hasUnresolvedDeepTokens(body) : hasUnresolvedTokens(body)
	// A reason entered in the confirm dialog goes in as typed, after token
	// resolution, so text such as "@home" is never read as a token.
	const reasonField = action.reason === true
		? 'reason'
		: (action.reason && typeof action.reason === 'object' ? (action.reason.field || 'reason') : '')
	if (reasonField && typeof context.reason === 'string') {
		body[reasonField] = context.reason
	}

	if (!url || bodyBlocked) {
		// eslint-disable-next-line no-console
		console.warn('[dispatchAction] api-call is missing its url or a required token is unresolved — skipping.', action)
		return { ok: false, error: new Error('api-call blocked') }
	}
	const verb = String(action.method || 'POST').toUpperCase()
	const method = { PUT: 'put', PATCH: 'patch', GET: 'get', DELETE: 'delete' }[verb] || 'post'
	const isDownload = action.download === true
	const [{ default: axios }, { generateUrl }, dialogs] = await Promise.all([
		import('@nextcloud/axios'),
		import('@nextcloud/router'),
		import('@nextcloud/dialogs'),
	])
	const target = /^https?:\/\//i.test(url) ? url : generateUrl(url)
	try {
		// Only pass a third axios config arg for a download call — an
		// explicit `undefined` third argument would otherwise change the
		// call shape for every existing (non-download) api-call consumer/test.
		// A GET sends the resolved params as the query string: it reads, as a
		// download of what the page shows (DqDoorlooptijd "Downloaden").
		// A DELETE carries its body as the request data (an unfreeze reason).
		const res = method === 'get'
			? await axios.get(target, isDownload ? { params: body, responseType: 'blob' } : { params: body })
			: method === 'delete'
				? await axios.delete(target, { data: body })
				: (isDownload
						? await axios[method](target, body, { responseType: 'blob' })
						: await axios[method](target, body))
		if (isDownload) {
			const filename = parseDispositionFilename(
				res && res.headers && res.headers['content-disposition'],
				interpolateActionString(action.filename, tokenCtx) || 'download.pdf',
			)
			triggerBlobDownload(res.data, filename)
		}
		const outcome = { ok: true, data: res && res.data }
		reportOutcome(action, context, { ...outcome, text: translateMessage(action.successMessage, context) || t('nextcloud-vue', 'Action completed.') }, dialogs)
		// A call that ends the page's record (a DELETE) leaves for
		// `onSuccessRoute` instead of refreshing a page that is gone.
		const leaveTo = !isDownload && action.onSuccessRoute && context.router && typeof context.router.push === 'function'
			? buildOnSuccessRoute(action.onSuccessRoute, answerRouteSource(action.onSuccessRoute, outcome.data))
			: null
		const shouldRefresh = isDownload ? action.refresh === true : action.refresh !== false
		if (leaveTo) {
			context.router.push(leaveTo)
		} else if (shouldRefresh) {
			emit(PAGE_REFRESH_CHANNEL, {})
		}
		if (!isDownload && action.openResponse) {
			openResponseUrl(action.openResponse, outcome.data)
		}
		return outcome
	} catch (error) {
		const serverMessage = error && error.response && error.response.data
			&& (error.response.data.error || error.response.data.message)
		reportOutcome(action, context, { ok: false, error, text: translateMessage(action.errorMessage, context) || serverMessage || t('nextcloud-vue', 'Action failed.') }, dialogs)
		return { ok: false, error }
	}
}

/**
 * One call of a `connect` action: `step` is an endpoint URL or
 * `{ url, method? }`, its URL run through the action token grammar. The
 * call posts `body` (the previous step's answer) unless the method is GET.
 *
 * @param {(string|{url: string, method?: string})} step The endpoint.
 * @param {object|undefined} body The request body.
 * @param {object} tokenCtx The token context the URL resolves against.
 * @param {object} deps `{ axios, generateUrl }`.
 * @return {Promise<unknown>} The answer's data. Throws on a failed call.
 */
async function connectStep(step, body, tokenCtx, deps) {
	const spec = typeof step === 'string' ? { url: step } : (step && typeof step === 'object' ? step : {})
	const raw = typeof spec.url === 'string' ? spec.url : ''
	const tokens = raw.match(/@[A-Za-z][\w.]*|\{objectId\}/g) || []
	const url = interpolateActionString(raw, tokenCtx)
	if (!url || tokens.some((token) => interpolateActionString(token, tokenCtx) === '')) {
		throw new Error(t('nextcloud-vue', 'This action is not configured completely.'))
	}
	const target = /^https?:\/\//i.test(url) ? url : deps.generateUrl(url)
	const method = String(spec.method || 'POST').toLowerCase()
	const res = method === 'get'
		? await deps.axios.get(target)
		: await deps.axios[['put', 'patch'].includes(method) ? method : 'post'](target, body === undefined ? {} : body)
	return res && res.data
}

/**
 * Execute a `connect` action, a hosted sign-in started from a row: ask
 * `prepare` what to connect, post that answer to `start`, and send the
 * browser to the consent URL in the `followField` of the start answer
 * (default `url`; only an http(s) URL or a server-relative path is
 * followed). The calls run in order with the reader's session, so a token
 * exchanged by the network never passes through the app. A failure in any
 * call shows its message and leaves the page as it was; the page finishes
 * the sign-in on return through its `returnAction`.
 *
 * Never throws: a failed call resolves `{ ok: false, error }` after the
 * error toast.
 *
 * @param {object} action The connect action (`prepare`, `start`,
 *   `followField?`, `errorMessage?`).
 * @param {object} context Runtime context; `context.tokenCtx` is the token
 *   context the URLs resolve against, and `context.navigate(url)`, when
 *   given, replaces `window.location.assign` for the consent URL.
 * @return {Promise<{ok: boolean, data?: unknown, url?: string, error?: unknown}>} The outcome.
 * @spec openspec/changes/index-connect-action/specs/manifest-actions/spec.md#requirement-a-row-action-starts-a-hosted-sign-in
 */
async function executeConnect(action, context) {
	const tokenCtx = context.tokenCtx || {}
	const [{ default: axios }, { generateUrl }, dialogs] = await Promise.all([
		import('@nextcloud/axios'),
		import('@nextcloud/router'),
		import('@nextcloud/dialogs'),
	])
	const deps = { axios, generateUrl }
	try {
		const request = await connectStep(action.prepare, undefined, tokenCtx, deps)
		const answer = await connectStep(action.start, request, tokenCtx, deps)
		const follow = resolveOpenResponse({ field: action.followField || 'url' }, answer)
		if (!follow) {
			throw new Error(t('nextcloud-vue', 'The sign-in did not answer where to continue.'))
		}
		if (typeof context.navigate === 'function') {
			context.navigate(follow.url)
		} else if (typeof window !== 'undefined') {
			window.location.assign(follow.url)
		}
		return { ok: true, data: answer, url: follow.url }
	} catch (error) {
		const serverMessage = error && error.response && error.response.data
			&& (error.response.data.error || error.response.data.message)
		const text = translateMessage(action.errorMessage, context) || serverMessage || (error && error.message) || t('nextcloud-vue', 'Action failed.')
		reportOutcome(action, context, { ok: false, error, text }, dialogs)
		return { ok: false, error }
	}
}

/**
 * Ask an `api-call` action's preview endpoint what the call would do, without
 * doing it. The preview is a GET on `preview.url` with the action's resolved
 * body as the query string, so the endpoint can answer a dry run.
 *
 * @param {object} action The api-call action (`preview: { url }`).
 * @param {{ tokenCtx?: object }} [context] The token context (row, object id).
 * @return {Promise<{ok: boolean, data?: unknown, error?: unknown}>} The preview answer.
 * @spec openspec/changes/endpoint-verb-actions/specs/manifest-actions/spec.md#requirement-an-api-call-action-can-show-a-preview-before-it-commits
 */
export async function fetchApiCallPreview(action, context = {}) {
	const tokenCtx = context.tokenCtx || {}
	const previewUrl = action && action.preview && typeof action.preview === 'object' ? action.preview.url : ''
	const url = interpolateActionString(previewUrl || '', tokenCtx)
	const hasPayload = action.payload && typeof action.payload === 'object' && !Array.isArray(action.payload)
	const body = hasPayload
		? dropOptionalUnresolvedDeep(resolveDeepTokens(action.payload, tokenCtx))
		: dropOptionalUnresolved(resolveFilterTokens(action.params || {}, tokenCtx))
	if (!url || (hasPayload ? hasUnresolvedDeepTokens(body) : hasUnresolvedTokens(body))) {
		return { ok: false, error: new Error('preview blocked') }
	}
	const [{ default: axios }, { generateUrl }] = await Promise.all([
		import('@nextcloud/axios'),
		import('@nextcloud/router'),
	])
	try {
		const res = await axios.get(/^https?:\/\//i.test(url) ? url : generateUrl(url), { params: body })
		return { ok: true, data: res && res.data }
	} catch (error) {
		return { ok: false, error }
	}
}

/**
 * The address an api-call's `openResponse` names in the call's answer: the
 * `field` dot-path (default `url`), when it holds an http(s) URL or a
 * server-relative path. Anything else (a `javascript:` URL, `//host`, no
 * value) gives null.
 *
 * @param {(boolean|string|{field?: string, newTab?: boolean})} openResponse The action's `openResponse`.
 * @param {unknown} data The call's answer.
 * @return {{url: string, newTab: boolean}|null} What to open, or null.
 * @spec openspec/specs/api-call-open-response/spec.md#requirement-an-api-call-can-open-what-the-call-answered
 */
export function resolveOpenResponse(openResponse, data) {
	const spec = typeof openResponse === 'string'
		? { field: openResponse }
		: (openResponse && typeof openResponse === 'object' ? openResponse : (openResponse === true ? {} : null))
	if (!spec || !data || typeof data !== 'object') {
		return null
	}
	const field = typeof spec.field === 'string' && spec.field !== '' ? spec.field : 'url'
	const value = field.split('.').reduce((obj, key) => (obj === null || obj === undefined ? obj : obj[key]), data)
	if (typeof value !== 'string') {
		return null
	}
	const url = value.trim()
	// A backslash or a control character can turn `/\\host` into another origin.
	const unsafeChar = [...url].some((char) => char === '\\' || char.charCodeAt(0) < 32)
	const safe = !unsafeChar && (/^https?:\/\//i.test(url) || (url.startsWith('/') && !url.startsWith('//')))
	return safe ? { url, newTab: spec.newTab === true } : null
}

/**
 * Open what an api-call answered (`openResponse`): in a new tab with
 * `newTab`, else in this one.
 *
 * @param {(boolean|string|object)} openResponse The action's `openResponse`.
 * @param {unknown} data The call's answer.
 */
function openResponseUrl(openResponse, data) {
	const target = resolveOpenResponse(openResponse, data)
	if (!target || typeof window === 'undefined') {
		return
	}
	if (target.newTab) {
		window.open(target.url, '_blank', 'noopener,noreferrer')
	} else {
		window.location.assign(target.url)
	}
}

/**
 * Execute an `object-action`: run the declared action `action.action` on the
 * page's object (`register` / `schema` / `objectId` from the action, else the
 * token context) with `action.inputs`, toast the outcome and refresh the page.
 * A 202 (queued or suspended) says the action runs in the background.
 *
 * @param {object} action The action (`action`, `inputs?`, `register?`, `schema?`, `objectId?`).
 * @param {object} context The runtime context (`tokenCtx`).
 * @return {Promise<{ok: boolean, data?: unknown, error?: unknown}>}
 * @spec openspec/specs/object-actions/spec.md#requirement-a-page-offers-the-actions-openregister-lists-for-an-object
 */
async function executeObjectAction(action, context) {
	const tokenCtx = context.tokenCtx || {}
	const address = {
		register: resolveAgentRef(action.register, tokenCtx.register, tokenCtx),
		schema: resolveAgentRef(action.schema, tokenCtx.schema, tokenCtx),
		id: resolveAgentRef(action.objectId, tokenCtx.objectId, tokenCtx),
	}
	const dialogs = await import('@nextcloud/dialogs')
	if (!action.action || !address.register || !address.schema || !address.id) {
		reportOutcome(action, context, { ok: false, text: t('nextcloud-vue', 'Action failed.') }, dialogs)
		return { ok: false, error: new Error('object-action without an action or an object') }
	}
	const inputs = action.inputs && typeof action.inputs === 'object' ? resolveDeepTokens(action.inputs, tokenCtx) : {}
	const { runObjectAction } = await import('../composables/useObjectActions.js')
	const result = await runObjectAction(address, action.action, inputs)
	if (!result.ok) {
		reportOutcome(action, context, { ok: false, text: translateMessage(action.errorMessage, context) || result.message || t('nextcloud-vue', 'Action failed.') }, dialogs)
		return { ok: false, error: new Error(result.message || 'object-action failed') }
	}
	const text = result.queued
		? t('nextcloud-vue', 'Started. It finishes in the background.')
		: (translateMessage(action.successMessage, context) || t('nextcloud-vue', 'Action completed.'))
	reportOutcome(action, context, { ok: true, data: result.data, text }, dialogs)
	if (action.refresh !== false) {
		emit(PAGE_REFRESH_CHANNEL, {})
	}
	const next = actionRunNext(result.data)
	if (next !== null) {
		emit(OBJECT_ACTION_NEXT_CHANNEL, { next, action: action.action, objectId: address.id })
	}
	return { ok: true, data: result.data }
}

/**
 * The `next` a macro run answered, when it moves the person on: `next` or
 * `list`. `stay`, an absent or an unknown value answer null, so the page
 * stays and refreshes as before.
 *
 * @param {object|undefined} data The run answer.
 * @return {string|null} `next`, `list`, or null.
 * @spec openspec/changes/macro-flows-with-next-item/specs/flow-engine/spec.md#requirement-a-manual-trigger-declares-where-the-person-goes-next
 */
export function actionRunNext(data) {
	const next = data && typeof data === 'object' ? data.next : null
	return next === 'next' || next === 'list' ? next : null
}

/**
 * Resolve an agent-action object reference (`register` / `schema` / `objectId`):
 * an explicitly-declared action value WINS (it may itself be an @-token string,
 * interpolated against the token context), otherwise it falls back to the page
 * object context default (`tokenCtx.register` / `.schema` / `.objectId`). An
 * unresolved token collapses to an empty string (never leaks a literal `@objectId`
 * to the server); a `{ slug | id }` object (a schema holder) is flattened to its
 * slug/id.
 *
 * @param {unknown} actionVal The action's explicit value (may be undefined or an @-token).
 * @param {unknown} ctxDefault The page-context default (`tokenCtx.<field>`).
 * @param {object} tokenCtx The token context the @-tokens resolve against.
 * @return {string} The resolved reference, or '' when unresolved/absent.
 */
function resolveAgentRef(actionVal, ctxDefault, tokenCtx) {
	let v = actionVal
	if (v === undefined || v === null || v === '') {
		v = ctxDefault
	} else if (typeof v === 'string') {
		v = interpolateActionString(v, tokenCtx)
	}
	if (v && typeof v === 'object') {
		return String(v.slug || v.id || '')
	}
	if (v === undefined || v === null) {
		return ''
	}
	return String(v)
}

/**
 * Execute an `agent` action: run a governed hermiq agent against the page's
 * OpenRegister object. Resolves the object context (`register` / `schema` /
 * `objectId` — explicit action fields override, else default to the page's
 * `@register` / `@schema` / `@objectId` context) and POSTs
 * `{ register, schema, objectId, resultField?, skill?, prompt? }` to hermiq's
 * object-RBAC-scoped run endpoint `/apps/hermiq/api/agents/{agent}/run-on-object`
 * (hermiq#41), which dispatches the governed `AgentRunRequestedEvent`.
 *
 * A first-class companion to `type:"api-call"` — the author declares "run agent
 * here" without hand-wiring the URL/body. `type:"api-call"` remains the escape
 * hatch for a bespoke body.
 *
 * Fail-closed. An unresolved REQUIRED `@objectId` (or a missing agent/register/
 * schema) BLOCKS the call (warn) rather than POSTing a literal token. On the
 * server's 202 it toasts `successMessage` (default 'Run queued') and — unless
 * `refresh: false` — bumps the page refresh signal. A 403 / 404 with a structured
 * error body fail-closes with that message; a 404 with NO structured body is read
 * as "hermiq absent" and toasts a graceful 'agent runtime unavailable' — the
 * dispatcher NEVER hard-requires hermiq to be installed. Never throws.
 *
 * @param {object} action The agent action (`agent`, `skill?`, `prompt?`,
 *   `resultField?`, `register?`, `schema?`, `objectId?`, `successMessage?`,
 *   `errorMessage?`, `refresh?`).
 * @param {object} context Runtime context; `context.tokenCtx` is the token
 *   context (`{ objectId?, object?, register?, schema?, workspace?, config? }`).
 * @return {Promise<{ok: boolean, data?: unknown, error?: unknown}>} The call outcome.
 */
async function executeAgentAction(action, context) {
	const tokenCtx = context.tokenCtx || {}
	const agent = resolveAgentRef(action.agent, undefined, tokenCtx)
	const register = resolveAgentRef(action.register, tokenCtx.register, tokenCtx)
	const schema = resolveAgentRef(action.schema, tokenCtx.schema, tokenCtx)
	const objectId = resolveAgentRef(action.objectId, tokenCtx.objectId, tokenCtx)

	if (!agent || !register || !schema || !objectId) {
		// eslint-disable-next-line no-console
		console.warn('[dispatchAction] agent action is missing its agent or a required object-context token (register/schema/objectId) is unresolved — skipping.', action)
		return { ok: false, error: new Error('agent action blocked') }
	}

	const body = { register, schema, objectId }
	const resultField = resolveAgentRef(action.resultField, undefined, tokenCtx)
	if (resultField) {
		body.resultField = resultField
	}
	const skill = resolveAgentRef(action.skill, undefined, tokenCtx)
	if (skill) {
		body.skill = skill
	}
	if (typeof action.prompt === 'string' && action.prompt !== '') {
		body.prompt = interpolateActionString(action.prompt, tokenCtx)
	}

	const [{ default: axios }, { generateUrl }, dialogs] = await Promise.all([
		import('@nextcloud/axios'),
		import('@nextcloud/router'),
		import('@nextcloud/dialogs'),
	])
	const target = generateUrl(`/apps/hermiq/api/agents/${encodeURIComponent(agent)}/run-on-object`)
	try {
		const res = await axios.post(target, body)
		const outcome = { ok: true, data: res && res.data }
		reportOutcome(action, context, { ...outcome, text: translateMessage(action.successMessage, context) || t('nextcloud-vue', 'Run queued') }, dialogs)
		if (action.refresh !== false) {
			emit(PAGE_REFRESH_CHANNEL, {})
		}
		return outcome
	} catch (error) {
		const response = error && error.response
		const status = response && response.status
		const serverMessage = response && response.data
			&& (response.data.error || response.data.message)
		// A 404 with NO structured error body = hermiq is not installed (the app
		// route 404s at the NC level) — surface a graceful "runtime unavailable"
		// rather than a fail-closed authorization message.
		const hermiqAbsent = status === 404 && !serverMessage
		const msg = hermiqAbsent
			? t('nextcloud-vue', 'Agent runtime unavailable')
			: (translateMessage(action.errorMessage, context) || serverMessage || t('nextcloud-vue', 'Action failed.'))
		reportOutcome(action, context, { ok: false, error, text: msg }, dialogs)
		return { ok: false, error }
	}
}

/**
 * POST the run-node call: `POST /apps/openregister/api/flows/{flowId}/nodes/{nodeId}/run`.
 *
 * This is the SECOND half of `run-node` (manifest-run-node-action / or-flow-run-node) —
 * the first half is `context.openRunNode` in the `dispatchAction` switch below, which
 * only OPENS the config dialog (or decides none is needed) and never itself waits for
 * the person. Once the rendering surface has a `config` object (from the dialog's
 * submit, or `{}` when the node's declared form was empty), it calls this directly —
 * it is not reached through `dispatchAction`'s switch, because by that point there is
 * no further "type" dispatch to do, only the call itself, same as `executeAgentAction`
 * is called directly by `case 'api-call'`'s sibling rather than re-entering the switch.
 *
 * Fail-closed exactly like `executeAgentAction`: an unresolved REQUIRED subject
 * (`action.subject`, defaulting to the page's `@objectId`) or a missing
 * `flowId`/`nodeId` BLOCKS the call (warn) rather than POSTing a literal token or an
 * incomplete subject reference. The subject sent is `{ uuid, register, schema }` —
 * OpenRegister's `FlowNodeRunController::resolveAuthorizedSubject()` needs all three
 * to resolve the object and evaluate the caller's object-RBAC permission on it; `register`
 * / `schema` default to the page's own `@register` / `@schema` context, the same
 * defaulting `agent` already uses.
 *
 * A 403 here means the caller holds no update permission on the subject
 * (OpenRegister's object-RBAC, evaluated server-side — RN-1(c)) — this function does not
 * special-case it beyond surfacing the server's message, the same fail-closed handling
 * `api-call` / `agent` already give a rejected call.
 *
 * @param {object} action The run-node action (`flowId`, `nodeId`, `subject?`,
 *   `register?`, `schema?`, `successMessage?`, `errorMessage?`, `refresh?`).
 * @param {object} context Runtime context — needs `context.tokenCtx` and, for a
 *   localised toast, `context.translate`.
 * @param {object} [config] The node's collected config (from its `configForm()`
 *   dialog), or `{}` for a node with no declared fields.
 * @return {Promise<{ok: boolean, data?: object, error?: Error}>} The call outcome —
 *   `data` is the created `FlowRun` on success.
 *
 * @spec openspec/specs/manifest-run-node-action/spec.md#requirement-a-run-node-action-invokes-one-flow-node-against-the-page-object
 */
export async function postRunNode(action, context, config = {}) {
	const tokenCtx = context.tokenCtx || {}
	const flowId = resolveAgentRef(action.flowId, undefined, tokenCtx)
	const nodeId = resolveAgentRef(action.nodeId, undefined, tokenCtx)
	const uuid = resolveAgentRef(action.subject, tokenCtx.objectId, tokenCtx)
	const register = resolveAgentRef(action.register, tokenCtx.register, tokenCtx)
	const schema = resolveAgentRef(action.schema, tokenCtx.schema, tokenCtx)

	if (!flowId || !nodeId || !uuid || !register || !schema) {
		// eslint-disable-next-line no-console
		console.warn('[dispatchAction] run-node is missing flowId/nodeId or a required subject token (objectId/register/schema) is unresolved — skipping.', action)
		return { ok: false, error: new Error('run-node blocked') }
	}

	const [{ default: axios }, { generateUrl }, dialogs] = await Promise.all([
		import('@nextcloud/axios'),
		import('@nextcloud/router'),
		import('@nextcloud/dialogs'),
	])
	const target = generateUrl(`/apps/openregister/api/flows/${encodeURIComponent(flowId)}/nodes/${encodeURIComponent(nodeId)}/run`)
	try {
		const res = await axios.post(target, { subject: { uuid, register, schema }, config: config || {} })
		const outcome = { ok: true, data: res && res.data }
		reportOutcome(action, context, { ...outcome, text: translateMessage(action.successMessage, context) || t('nextcloud-vue', 'Run completed.') }, dialogs)
		if (action.refresh !== false) {
			emit(PAGE_REFRESH_CHANNEL, {})
		}
		return outcome
	} catch (error) {
		const response = error && error.response
		const serverMessage = response && response.data
			&& (response.data.error || response.data.message)
		reportOutcome(action, context, { ok: false, error, text: translateMessage(action.errorMessage, context) || serverMessage || t('nextcloud-vue', 'Action failed.') }, dialogs)
		return { ok: false, error }
	}
}

/**
 * Dispatch a v2 manifest action.
 *
 * @param {object} action The action object from the manifest.
 * @param {string} [action.type] Dispatch type: "handler" | "open-modal" | "open-page" | "navigate" |
 *   "object-op" | "patch" | "export" | "open-form" | "refresh" | "api-call" | "agent".
 *   When absent, treated as "handler" for v1 backward compatibility.
 * @param {string} [action.handler] Registry key for "handler" type. For "export": the optional
 *   handler invoked by the host with the dialog's confirm payload (`{ format, entity }`).
 * @param {Array} [action.args] Arguments spread to the handler function.
 * @param {string} [action.target] Target for "open-modal", "open-page", and "navigate" types.
 * @param {object} [action.props] Props forwarded to modal for "open-modal" type.
 * @param {string} [action.op] "object-op" only: mutation verb — "patch" | "delete" | "create".
 * @param {object} [action.values] "object-op" only: the verb's payload — the partial object
 *   merged over the row for "patch", the new object's properties for "create"; ignored for "delete".
 * @param {boolean} [action.confirm] "object-op" only: confirm-gating INTENT consumed by the
 *   rendering host (CnWidgetObjectTable routes it through CnConfirmDialog) — the dispatcher
 *   itself never gates; it is called after any confirmation already happened.
 * @param {Array<{id: string, label: string}>} [action.entities] "export" only: selectable
 *   entity types offered by the export launcher (e.g. Leads / Requests). Optional — when
 *   absent the dialog shows only the format picker.
 * @param {Array<string|{id: string, label: string}>} [action.formats] "export" only: the
 *   offered export formats (bare ids like "csv" or full `{id, label}` entries). Optional —
 *   the dialog's built-in Excel/CSV defaults apply when absent.
 * @param {string} [action.description] "export" only: pre-translated description shown
 *   above the pickers.
 * @param {string} [action.url] "api-call" only: the app endpoint — app-relative (routed
 *   through generateUrl) or absolute. May interpolate the shared URL tokens
 *   (`@objectId`, `@object.<field>`, `@workspace.<key>`, `@config.<key>`, and the
 *   `{objectId}` brace form).
 * @param {string} [action.method] "api-call" only: "POST" (default) | "PUT" | "PATCH" (changes only the fields in the body) | "GET" (the resolved params as the query string) | "DELETE" (the body as request data).
 * @param {object} [action.payload] "api-call" only: the JSON body — preferred over `params`.
 *   Values resolve the shared `@`-token grammar RECURSIVELY at any nesting depth (objects
 *   and arrays of objects, e.g. `{ dataRefs: [{ id: '@objectId' }] }`); optional (`…?`)
 *   tokens drop when unresolved anywhere in the tree, an unresolved REQUIRED token blocks
 *   the call. When set, `params` is ignored.
 * @param {object} [action.params] "api-call" only: legacy JSON body (ignored when `payload`
 *   is set). Values pass the shared filter-token grammar ONE level deep; optional (`…?`)
 *   tokens drop when unresolved, an unresolved REQUIRED token blocks the call.
 * @param {(boolean|string|object)} [action.openResponse] "api-call" only: open the address
 *   the answer holds at `field` (default `url`) after a successful call, in a new tab with
 *   `newTab: true`; `true` reads `url`, a string names the field.
 * @param {boolean} [action.download] "api-call" only: request the response as a binary blob
 *   (`responseType: 'blob'`) and trigger a browser file download instead of a JSON
 *   toast+refresh cycle. Default `false`.
 * @param {string} [action.filename] "api-call" `download: true` only: fallback filename when
 *   the response carries no `Content-Disposition` header (falls back further to
 *   `'download.pdf'`). Interpolates the same token grammar as `url`.
 * @param {string} [action.successMessage] "api-call" / "open-form": pre-translated success
 *   toast text (a library default applies when absent).
 * @param {string} [action.errorMessage] "api-call" / "open-form": pre-translated error toast
 *   text (falls back to the server's `error`/`message`, then a library default).
 * @param {boolean} [action.refresh] "api-call" / "agent" only: bump the `cn:page:refresh` signal
 *   after a successful call. Default `true` — EXCEPT for a `download: true` api-call, whose
 *   default is `false` (a file download normally shouldn't also force-refetch every widget); set
 *   the flag explicitly either way to override.
 * @param {string} [action.agent] "agent" only (REQUIRED): the hermiq agent uuid to run against
 *   the page object. POSTed to `/apps/hermiq/api/agents/{agent}/run-on-object` (hermiq#41).
 * @param {string} [action.skill] "agent" only: optional skill id folded into the governed run.
 * @param {string} [action.prompt] "agent" only: optional prompt (interpolates the shared `@`-token
 *   grammar inline — `@objectId`, `@object.<field>`, `@workspace.<key>`, `@config.<key>`).
 * @param {string} [action.resultField] "agent" only: object field the agent's result is written to.
 * @param {string} [action.register] "agent" / "open-form": OpenRegister register slug (agent:
 *   defaults to the page object context's `@register`).
 * @param {string} [action.schema] "agent" / "open-form": OpenRegister schema slug (agent: defaults
 *   to the page object context's `@schema`).
 * @param {string} [action.objectId] "agent" only: the target object id (defaults to the page
 *   object context's `@objectId`). An unresolved required token BLOCKS the call (fail-closed).
 *
 * @param {object} context Runtime context.
 * @param {object} [context.router] Vue Router instance. Required for "open-page" and "navigate".
 * @param {Function} [context.showNotice] "api-call" / "agent" / run-node: draws a notice in the
 *   card the action ran from. Used instead of the toast when the answer carries `notice`, or the
 *   action sets `noticeInline: true` (card-state-notices).
 * @param {object} [context.registry] Component registry (Record<string, { kind, component }>).
 *   Required for "open-modal" type.
 * @param {object} [context.handlers] Map of handler name → function, called with the action's spread args. A
 *   "handler" name it lacks resolves against `context.registry` (as on an index page), called with
 *   `{ actionId, item, args }`: `item` is `context.row`, else the last arg.
 * @param {(key: string, props?: object) => void} [context.openModal] Opens a modal.
 *   Required for "open-modal" type.
 * @param {(action: object) => void} [context.openExport] Opens the shared
 *   CnMassExportDialog configured from the action. Required for "export" type —
 *   CnPageRenderer pre-binds it in the `cnDispatchAction` context.
 * @param {(action: object) => void} [context.openForm] Opens the schema-driven
 *   create dialog. Required for "open-form" type — the rendering surface
 *   (CnActionButtons) provides it, mirroring `openExport`. On a successful save the
 *   surface navigates to `action.onSuccessRoute` (a route NAME string, or
 *   `{name, paramField?, objectParam?}`) via {@link buildOnSuccessRoute}, which merges
 *   the saved object's id into the route params so the navigation can deep-link to the
 *   created object.
 * @param {(action: object) => void} [context.openRunNode] Opens the
 *   node-config dialog (or runs immediately for an empty config form) and
 *   POSTs to OpenRegister's direct-invoke endpoint on submit. Required for
 *   "run-node" type — the rendering surface (CnActionButtons) provides it,
 *   mirroring `openForm`.
 * @param {{objectId?: (string|number), object?: object, workspace?: object, config?: object}} [context.tokenCtx]
 *   Token context "api-call" URLs/params resolve against (the same shape
 *   `resolveFilterTokens` / `interpolateUrlTokens` take).
 * @param {(app: string, text: string, vars?: object) => string} [context.translate] The consumer's bound `t()`, the same
 *   `cnTranslate` CnAppRoot provides to the page chrome. Applied to the
 *   manifest-authored `successMessage` / `errorMessage` of "api-call" and
 *   "agent" so their toasts follow the user's language. Omitted (or a
 *   catalogue miss) leaves the message byte-identical.
 * @param {object} [context.objectStore] Object store instance (useObjectStore shape).
 *   Required for "object-op" type. All mutations go through `saveObject` / `deleteObject`
 *   so store caches (and their no-mutation-on-error semantics) apply.
 * @param {{register: (string|number), schema: (string|number)}} [context.source] The widget's
 *   declarative source the mutation targets. Required for "object-op" type.
 * @param {object} [context.row] The row object a row-scoped "object-op" (patch/delete) mutates.
 *
 * @return {Promise<object|boolean|null>|undefined} For "object-op": the store call's promise —
 *   the saved object (or `null` on a rejected write) for patch/create, `true`/`false` for
 *   delete. The store only mutates its local caches on SUCCESS, so a backend (RBAC) rejection
 *   surfaces via the store's `errors[type]` without any local state change. For "api-call":
 *   a promise of `{ ok, data?, error? }` (toasts + refresh already handled). All other types
 *   return undefined.
 */
/**
 * Run an action with a `resolve` block: look its record up, then dispatch it
 * with the record as `@resolved` in its token context. Without a record the
 * action does not run and the reader is told why (`resolve.reason`).
 *
 * @param {object} action The action.
 * @param {object} context The dispatch context.
 * @return {Promise<unknown>} What the dispatch returns, or `{ ok: false }` without a record.
 * @spec openspec/specs/manifest-actions/spec.md#requirement-an-action-can-name-a-looked-up-record
 */
async function dispatchResolved(action, context) {
	const tokenCtx = context.tokenCtx || {}
	const record = await resolveActionRecord(action.resolve, tokenCtx)
	if (!record) {
		const dialogs = await import('@nextcloud/dialogs')
		if (typeof dialogs.showError === 'function') {
			dialogs.showError(translateMessage(action.resolve.reason, context) || t('nextcloud-vue', 'Nothing to act on.'))
		}
		return { ok: false, error: new Error('resolve found no record') }
	}
	return dispatchAction(action, { ...context, resolvedRecord: record, tokenCtx: { ...tokenCtx, resolved: record } })
}

export function dispatchAction(action, context = {}) {
	if (!action || typeof action !== 'object') {
		// eslint-disable-next-line no-console
		console.warn('[dispatchAction] Received invalid action:', action)
		return
	}

	// An action with a `resolve` block looks its record up first, every time
	// it runs, so it never acts on a record that closed since the page drew.
	if (actionNeedsResolve(action) && !context.resolvedRecord) {
		return dispatchResolved(action, context)
	}

	// Missing type is treated as "handler" for v1 backward compatibility
	const type = action.type || 'handler'

	switch (type) {
		case 'handler': {
			const handlerName = action.handler
			const handlers = context.handlers || {}

			if (handlerName && typeof handlers[handlerName] === 'function') {
				handlers[handlerName](...(action.args ?? []))
				break
			}
			// The manifest's handlers are JSON; a function the app registered
			// answers the name as it does on an index page, with the row as item.
			const registered = resolveRegisteredHandler(handlerName, context.registry)
			if (registered) {
				const args = action.args ?? []
				const item = context.row ?? (args.length > 0 ? args[args.length - 1] : null)
				return registered({ actionId: action.id, item, args })
			}
			// eslint-disable-next-line no-console
			console.warn(`[dispatchAction] Handler "${handlerName}" not found in context.handlers.`)
			return
		}

		case 'open-modal': {
			const target = action.target
			const entry = resolveModalEntry(context.registry, target)

			if (!entry) {
			// eslint-disable-next-line no-console
				console.warn(`[dispatchAction] open-modal target "${target}" not found in registry.`)
				return
			}

			if (entry.kind !== 'modal') {
			// eslint-disable-next-line no-console
				console.warn(`[dispatchAction] open-modal target "${target}" has kind "${entry.kind}" (expected "modal").`)
				return
			}

			if (typeof context.openModal !== 'function') {
			// eslint-disable-next-line no-console
				console.warn('[dispatchAction] open-modal requires context.openModal to be a function.')
				return
			}

			// A prop that is exactly a token (`"objectId": "@objectId"`) resolves
			// against the page's object; one the page cannot answer stays as written.
			const props = context.tokenCtx ? resolveDeepTokens(action.props ?? {}, context.tokenCtx) : (action.props ?? {})
			context.openModal(target, props)
			break
		}

		case 'open-page': {
			if (!context.router) {
			// eslint-disable-next-line no-console
				console.warn('[dispatchAction] open-page requires context.router to be a Vue Router instance.')
				return
			}
			context.router.push({ name: action.target })
			break
		}

		case 'navigate': {
			// A target is a URL exactly as `url` is, so it runs the same token
			// grammar. Without this a manifest's `{objectId}` reached the router
			// as those nine literal characters and landed in the address bar.
			const target = interpolateActionString(action.target || '', context.tokenCtx || {})

			// An external target is not a route. Rendering surfaces should give it
			// to the browser as a real link (CnActionButtons does); this is the
			// fallback for a programmatic dispatch, and it must not reach the
			// router — see isExternalActionTarget.
			if (isExternalActionTarget(target)) {
				window.open(target, '_blank', 'noopener,noreferrer')
				break
			}
			// A page of the instance outside this app (`/index.php/apps/...`)
			// is a page load; the app's router does not know it.
			if (isInstancePageTarget(target)) {
				window.open(target, '_self')
				break
			}
			if (!context.router) {
			// eslint-disable-next-line no-console
				console.warn('[dispatchAction] navigate requires context.router to be a Vue Router instance.')
				return
			}
			context.router.push(target)
			break
		}

		case 'export': {
		// An export that names a table (`exportId`) asks that table on the
		// page to download its rows as CSV (`cn:widget:export`).
			if (typeof action.exportId === 'string' && action.exportId !== '') {
				emit('cn:widget:export', { exportId: action.exportId })
				break
			}
			// Export launcher (Wave 1, nextcloud-vue#91): the host page opens the
			// shared CnMassExportDialog configured via the action's entities[] /
			// formats[]; the dialog's confirm payload routes to the action's
			// optional `handler` (the app's export service does the download).
			if (typeof context.openExport !== 'function') {
			// eslint-disable-next-line no-console
				console.warn('[dispatchAction] export requires context.openExport to be a function.')
				return
			}
			context.openExport(action)
			break
		}

		case 'open-form': {
		// Schema-driven create dialog (Wave 3, nextcloud-vue#91): the
		// rendering surface (CnActionButtons) mounts the shared
		// CnAdvancedFormDialog and handles the save — mirroring how
		// `export` delegates to the host's CnMassExportDialog.
			if (typeof context.openForm !== 'function') {
			// eslint-disable-next-line no-console
				console.warn('[dispatchAction] open-form requires context.openForm to be a function.')
				return
			}
			context.openForm(action)
			break
		}

		case 'run-node': {
		// Direct flow-node invocation (manifest-run-node-action / RN-4):
		// SAME shape as open-form, deliberately — the rendering surface
		// (CnActionButtons) resolves the node's own config form, opens a
		// generic dialog when it has fields (skips it when empty), and
		// POSTs subject+config to OpenRegister's
		// /api/flows/{flowId}/nodes/{nodeId}/run on submit. This case
		// resolves as soon as the dialog OPENS (or the empty-form call
		// starts) — it does NOT wait for the person to answer, matching
		// every other consumer's assumption that dispatchAction's Promise
		// means "the call happened", not "the human decided" (see design.md
		// RN-4 for why an awaiting-on-UI shape was rejected).
			if (typeof context.openRunNode !== 'function') {
			// eslint-disable-next-line no-console
				console.warn('[dispatchAction] run-node requires context.openRunNode to be a function.')
				return
			}
			context.openRunNode(action)
			break
		}

		case 'refresh': {
		// Page-level refresh (Wave 3, nextcloud-vue#91): bump the SAME
		// `cn:page:refresh` event-bus signal the page overflow menu's
		// Refresh item broadcasts — every endpoint-bound / bus-subscribed
		// widget on the page force-refetches past its shared cache.
			emit(PAGE_REFRESH_CHANNEL, {})
			break
		}

		case 'api-call': {
		// POST/PUT an app endpoint + toast + refresh (Wave 3). Any
		// `confirm` on the action is INTENT the rendering surface consumed
		// BEFORE calling the dispatcher (object-op precedent) — no gating
		// happens here.
			return executeApiCall(action, context)
		}

		case 'connect': {
		// A hosted sign-in from a row: prepare, start, then follow the
		// consent URL the start answer names (nextcloud-vue#4005).
			return executeConnect(action, context)
		}

		case 'object-action': {
		// Run an action OpenRegister declares on the object's schema
		// (object-actions-declared-and-run): POST its inputs, toast, refresh.
		// A surface that needs an inputs dialog (CnActionButtons) opens it
		// before dispatching here.
			return executeObjectAction(action, context)
		}

		case 'agent': {
		// Run a governed hermiq agent against the page object (hermiq#41). A
		// first-class companion to api-call: resolves the object context
		// (register/schema/objectId) and POSTs run-on-object. Any `confirm`
		// on the action is INTENT the rendering surface consumed BEFORE
		// dispatch (api-call / object-op precedent) — no gating here. hermiq
		// is NOT hard-required: an app-level 404 surfaces a graceful toast.
			return executeAgentAction(action, context)
		}

		case 'toggle': {
		// A toggle is a stateful two-way control (GET state on mount,
		// write on click) — it is RENDERED by the header-actions surface
		// (CnActionButtons), never dispatched as a one-shot action.
		// eslint-disable-next-line no-console
			console.warn('[dispatchAction] "toggle" is a stateful header-actions control rendered by CnActionButtons — it cannot be dispatched.')
			return
		}

		case 'patch': {
		// Shorthand for object-op `op: 'patch'` (widget-chrome): `set` is the
		// values, and `@user` names the signed-in user as `@me` does.
			const values = {}
			for (const [key, value] of Object.entries(action.set || action.values || {})) {
				values[key] = value === '@user' ? '@me' : value
			}
			return dispatchAction({ ...action, type: 'object-op', op: 'patch', values }, context)
		}

		case 'object-op': {
		// Declarative mutation of an OpenRegister object, dispatched via the
		// shared object store (ADR-049). The manifest declares INTENT only:
		// authorization-shaped fields on the action (`role`, `allow`, …) are
		// NEVER consulted here — OpenRegister RBAC is the single authority
		// (ADR-022 / ADR-023) and a forbidden mutation is rejected server-side.
		// The store mutates its caches only on success, so a rejected write
		// surfaces as an error with no local state change.
			const op = action.op
			if (op !== 'patch' && op !== 'delete' && op !== 'create') {
			// eslint-disable-next-line no-console
				console.warn(`[dispatchAction] object-op has invalid op "${op}" (expected patch | delete | create).`)
				return
			}
			const store = context.objectStore
			if (!store || typeof store.saveObject !== 'function' || typeof store.deleteObject !== 'function') {
			// eslint-disable-next-line no-console
				console.warn('[dispatchAction] object-op requires context.objectStore (useObjectStore shape).')
				return
			}
			const source = context.source
			if (!source || !source.register || !source.schema) {
			// eslint-disable-next-line no-console
				console.warn('[dispatchAction] object-op requires context.source with register + schema.')
				return
			}
			const type = resolveObjectOpType(store, source)
			// The values take the dynamic tokens a filter takes (`@now`, `@me`,
			// `@objectId`, ...), so "check in" can stamp the moment it was pressed.
			const values = resolveDeepTokens({ ...(action.values || {}) }, context.tokenCtx || {})

			if (op === 'create') {
				return store.saveObject(type, values)
			}

			const row = context.row
			const id = rowObjectId(row)
			if (id === null) {
			// eslint-disable-next-line no-console
				console.warn(`[dispatchAction] object-op "${op}" is row-scoped and requires context.row with an id.`)
				return
			}
			if (op === 'delete') {
				return store.deleteObject(type, id)
			}
			// patch: only the action's values, as a PATCH, so every other key
			// keeps its stored value. A store without patchObject writes the
			// row's object merged with the values.
			if (typeof store.patchObject === 'function') {
				return store.patchObject(type, id, values)
			}
			return store.saveObject(type, { ...row, ...values, id })
		}

		default:
		// eslint-disable-next-line no-console
			console.warn(`[dispatchAction] Unknown action type "${type}".`)
	}
}
