/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * visibleWhen — the shared declarative visibility predicate (Wave 1 banner
 * shape, generalised in Wave 3 of nextcloud-vue#91 for manifest actions).
 *
 * A `visibleWhen` condition is
 * `{ appInstalled?, readerGroups?, endpoint?, source?, field?, op?, value }`.
 * `{ all }` / `{ any }` compose conditions and `{ not }` negates one. A `not`
 * shows the element only when its condition was DECIDED false: while that
 * condition is pending, or when it fails, the element stays hidden as for any
 * other condition (visible-when-not).
 *
 * `appInstalled` is a precondition rather than a mode: it names the Nextcloud
 * app that backs the guarded element, and it is checked before anything else.
 * On its own it IS the whole condition; combined with one of the modes below
 * it gates that mode. It exists because the menu's `visibleIf` already spoke
 * this word and `visibleWhen` did not, so the same manifest vocabulary meant
 * two different things in two places.
 *
 * `readerGroups` is a precondition the same way: the reader must be in at least
 * one listed Nextcloud group. It hides a control and never replaces the check
 * of the endpoint behind it. Until the groups are known it reads false.
 *
 * The value itself comes from one of THREE evaluation modes (first match wins):
 *
 *  1. `endpoint` — GET a same-origin JSON endpoint; `field` is a dot-path
 *     into the response body. `@objectId` and `@object.<field>` in the
 *     endpoint resolve against the caller's record.
 *  2. `source` — `{ register, schema, filter? }`, an OpenRegister object
 *     query (`filter` supports the shared @-token grammar). `field` is a
 *     dot-path into the FIRST result; omit it — or use `@total` — to
 *     compare the collection total.
 *  3. Neither — the LOCAL mode (Wave 3): `field` is a dot-path into the
 *     caller's object context (`ctx.object`, e.g. the loaded detail-page
 *     record) — no request is made. This is how detail header actions gate
 *     on the current record's state (`{ field: "lifecycleState", op: "eq",
 *     value: "approved" }`).
 *
 * `op` is `eq | neq | gt | gte | lt | lte | empty | notEmpty | in | anyOf |
 * contains` (default `eq`); `anyOf` matches a list value that shares an entry
 * with the listed `value`, `contains` a list value that holds `value`. `value` is the
 * literal right-hand side. Evaluation is FAIL-SAFE: any fetch / shape error
 * resolves `false` (hidden) — a broken predicate never breaks a page.
 *
 * manifest-form-logic adds `evaluateVisibleWhenLocal(cond, data)`, a SYNC
 * counterpart to `evaluateVisibleWhen()` for the LOCAL mode only, composed
 * from `readVisibleWhenPath` + `compareVisibleWhen` with no fetch / promise.
 * `CnFormPage` calls it on every form-data change so conditions gating one
 * field on another's live value resolve without flicker. `endpoint` /
 * `source` conditions on form fields still go through the async
 * `evaluateVisibleWhen()`, evaluated once at mount and cached.
 *
 * @module utils/visibleWhen
 */

import { pendingEndpointRead, shareEndpointRead } from '../composables/useEndpointSource.js'
import { isAppInstalled } from './appInstalled.js'
import { batchedAppRead } from './batchedAppReads.js'
import { batchedListCount, isBatchableFilter } from './batchedListCount.js'
import { countKey, trackCounts } from './countsInFlight.js'
import { discardResponseBody } from './discardResponseBody.js'
import { featureEnabled } from './featureFlags.js'
import { countFilterParams } from './fetchFilterCounts.js'
import { buildHeaders, buildQueryString, prefixUrl } from './headers.js'
import { interpolateUrlTokens } from './interpolateUrlTokens.js'
import { resolveFilterTokens, resolveFilterValue } from './resolveFilterTokens.js'
import { currentUserGroupsFailed, loadCurrentUserGroups, peekCurrentUserGroups } from './userGroupsPeek.js'

/** Supported visibleWhen comparison operators. */
export const VISIBLE_WHEN_OPS = ['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'empty', 'notEmpty', 'in', 'anyOf', 'contains']

/**
 * Read a dot-path off an object (`'a.b.c'`); the object itself when no
 * field is given.
 *
 * @param {object} data The source object.
 * @param {string} [field] Dot-path into the object.
 * @return {unknown} The value at the path (undefined on a missing segment).
 */
export function readVisibleWhenPath(data, field) {
	if (!field) {
		return data
	}
	return String(field).split('.').reduce((obj, key) => (obj === null || obj === undefined ? obj : obj[key]), data)
}

/**
 * Whether a value is a date string: not a number, and a moment `Date.parse`
 * can read.
 *
 * @param {unknown} value The value.
 * @return {boolean}
 */
function isDateLike(value) {
	return typeof value === 'string' && value.trim() !== '' && !Number.isFinite(Number(value)) && Number.isFinite(Date.parse(value))
}

/**
 * Apply a visibleWhen comparison operator. Ordering operators coerce both
 * sides to Number; equality compares loosely-normalized primitives
 * (`String(a) === String(b)` when types differ) so `"3" eq 3` holds for
 * JSON round-trips.
 *
 * @param {unknown} actual The resolved left-hand value.
 * @param {string} op The operator (`eq` when unknown).
 * @param {unknown} expected The declared right-hand value.
 * @param {{objectId?: (string|number), object?: object, workspace?: object, config?: object}} [ctx] Token-resolution
 *   context for the right-hand side, so `@object.<field>` and `@workspace.<key>` resolve
 *   as well as `@me`. Omitted, only the context-free tokens resolve.
 * @return {boolean} Whether the comparison holds.
 */
export function compareVisibleWhen(actual, op, expected, ctx) {
	const operator = VISIBLE_WHEN_OPS.includes(op) ? op : 'eq'
	// `empty` takes no `value`. It is the one question eq cannot ask: an unset
	// field arrives as undefined, null or '' depending on the store and the
	// serialiser, and `String(null)` is the word "null" rather than blank.
	if (operator === 'empty' || operator === 'notEmpty') {
		const blank = actual === undefined || actual === null || actual === ''
			|| (Array.isArray(actual) === true && actual.length === 0)
		return operator === 'empty' ? blank : !blank
	}
	// The shared @-token grammar, so a condition can name the READER (`@me`)
	// rather than a literal only the server knows.
	const right = resolveFilterValue(expected, ctx || {})
	// `in` holds when the left-hand value is one of the listed values
	// (screens-page-lenses: a widget shown under several chips).
	if (operator === 'in') {
		const list = Array.isArray(right) ? right : [right]
		return list.some((entry) => entry === actual || String(entry) === String(actual))
	}
	// `anyOf` holds when the value, or any entry of a list value, is one of
	// the listed values: a record whose `dataCategories` holds "health" among
	// others matches `anyOf ["health", "ethnicity"]` (DqSociaalDomein).
	// `contains` holds when the value is a list holding the given value: a
	// case type whose `overviewCards` list names a card switches it on.
	if (operator === 'contains') {
		if (!Array.isArray(actual) || right === undefined || right === null) {
			return false
		}
		return actual.some((entry) => entry === right || String(entry) === String(right))
	}
	if (operator === 'anyOf') {
		const list = Array.isArray(right) ? right : [right]
		const values = Array.isArray(actual) ? actual : [actual]
		return values.some((value) => value !== undefined && value !== null
			&& list.some((entry) => entry === value || String(entry) === String(value)))
	}
	if (operator === 'eq' || operator === 'neq') {
		const equal = actual === right || String(actual) === String(right)
		return operator === 'eq' ? equal : !equal
	}
	let a = Number(actual)
	let b = Number(right)
	// Two dates (`dueAt` against `@today`) compare as moments; a value that
	// is a number on either side never reads as a date.
	if ((!Number.isFinite(a) || !Number.isFinite(b)) && isDateLike(actual) && isDateLike(right)) {
		a = Date.parse(actual)
		b = Date.parse(right)
	}
	if (!Number.isFinite(a) || !Number.isFinite(b)) {
		return false
	}
	if (operator === 'gt') {
		return a > b
	}
	if (operator === 'gte') {
		return a >= b
	}
	if (operator === 'lt') {
		return a < b
	}
	return a <= b
}

/**
 * Whether the reader is in at least one of the listed groups. Unknown groups
 * (`null`, still loading) and an empty list both read false.
 *
 * @param {string[]} listed The condition's `readerGroups`.
 * @param {string[]|null} groups The reader's group ids, or null while loading.
 * @return {boolean} Whether one listed group is the reader's.
 * @spec openspec/specs/visible-when-reader-groups/spec.md#requirement-a-visiblewhen-condition-can-require-the-reader-to-be-in-a-group
 */
export function readerInGroups(listed, groups) {
	return Array.isArray(groups) && listed.some((id) => typeof id === 'string' && groups.includes(id))
}

/**
 * Whether a condition carries an `expression`. Only the page's sandboxed
 * evaluator answers one, so the shared predicate never runs it and hides.
 *
 * @param {object} cond The visibleWhen condition.
 * @return {boolean} True with an expression.
 * @spec openspec/specs/code-frame/spec.md#requirement-expressions-run-in-one-sandboxed-frame-per-page
 */
function hasExpression(cond) {
	return typeof cond.expression === 'string' && cond.expression !== ''
}

/**
 * Whether a `readerGroups` condition has nothing else to decide: no mode and
 * no other precondition next to it.
 *
 * @param {object} cond The visibleWhen condition.
 * @return {boolean} True when `readerGroups` is the whole condition.
 */
function isReaderGroupsOnly(cond) {
	return !cond.field && !cond.endpoint && !cond.source && !cond.workspace && !cond.appInstalled
}

/**
 * Whether a condition reads the page workspace context (`workspace: "<key>"`).
 * Such a condition is answered synchronously from the reactive bag, so a
 * widget appears and disappears the moment a page control writes its key
 * (screens-page-lenses). A condition that also names an endpoint or a source
 * is not a workspace condition.
 *
 * @param {object|null} cond The visibleWhen condition.
 * @return {boolean} True for a workspace-mode condition.
 * @spec openspec/specs/page-lenses/spec.md#requirement-a-widget-can-be-shown-by-a-workspace-value
 */
export function isWorkspaceCondition(cond) {
	return Boolean(cond) && typeof cond === 'object' && typeof cond.workspace === 'string' && cond.workspace !== ''
		&& !cond.endpoint && !cond.source
}

/**
 * Evaluate a workspace-mode condition against the workspace bag. No fetch.
 * A key nobody wrote is unset, so only `empty` and `neq` hold for it.
 *
 * @param {{workspace: string, op?: string, value?: unknown}} cond The condition.
 * @param {object} [workspace] The plain workspace bag.
 * @return {boolean} Whether the guarded element shows.
 * @spec openspec/specs/page-lenses/spec.md#requirement-a-widget-can-be-shown-by-a-workspace-value
 */
export function evaluateWorkspaceCondition(cond, workspace) {
	const bag = workspace && typeof workspace === 'object' ? workspace : {}
	return compareVisibleWhen(bag[cond.workspace], cond.op || 'eq', cond.value, { workspace: bag })
}

/**
 * GET a condition's url as JSON, once per `ctx.remoteReads` when the caller
 * passes one (a `Map`).
 *
 * A caller that evaluates the same conditions again for the same record (a
 * header action bar re-checked on every refresh of the page's object context)
 * hands in one map per record, so each url is asked once and every later
 * evaluation reuses the answer, in flight or settled. A refused read is
 * forgotten, so the next evaluation asks again. Without a map every call
 * fetches, as before. An endpoint whose url names no record (`@objectId`,
 * `@object.<field>`) is remembered in `ctx.recordFreeReads` instead when the
 * caller passes that map, so a read made before the record loaded is reused
 * after it did.
 *
 * @param {{remoteReads?: Map<string, Promise<unknown>>}|undefined} ctx The caller's context.
 * @param {string} url The app-relative url; it is prefixed here.
 * @param {string} kind `endpoint` or `source`, for the error.
 * @return {Promise<unknown>} The parsed body.
 * @spec openspec/specs/action-buttons/spec.md#requirement-a-header-actions-remote-conditions-are-read-once-per-record
 */
function rememberedRead(ctx, url, kind) {
	const memo = ctx && ctx.remoteReads instanceof Map ? ctx.remoteReads : null
	if (memo && memo.has(url)) {
		return memo.get(url)
	}
	const read = inFlightRead(url, kind)
	if (memo) {
		memo.set(url, read)
		read.catch(() => memo.delete(url))
	}
	return read
}

/**
 * The GETs of condition urls that are still running, by url.
 *
 * @type {Map<string, Promise<unknown>>}
 */
const IN_FLIGHT_READS = new Map()

/**
 * GET a condition's url as JSON, sharing a read of the same url that is still
 * running.
 *
 * A detail page evaluates its grid widgets', its tab stacks' and its header
 * actions' conditions at the same moment, each on its own, and a case page
 * asked `case-types/{id}/terms` three times and `cases/{id}/completeness`
 * twice per open. A read is shared only while it runs: once it settles the
 * url is forgotten, so a later evaluation asks again and nothing goes stale.
 *
 * @param {string} url The app-relative url; it is prefixed here.
 * @param {string} kind `endpoint` or `source`, for the error.
 * @return {Promise<unknown>} The parsed body.
 * @spec openspec/specs/visible-when-reads/spec.md#requirement-identical-condition-reads-that-run-at-the-same-time-are-asked-once
 * @spec openspec/specs/visible-when-reads/spec.md#requirement-a-condition-read-and-an-endpoint-source-read-of-one-url-share-one-get-while-it-runs
 */
function inFlightRead(url, kind) {
	if (IN_FLIGHT_READS.has(url)) {
		return IN_FLIGHT_READS.get(url)
	}
	// A widget's endpointSource GET of this url may already be running: join it.
	const joined = kind === 'endpoint' ? pendingEndpointRead(url) : null
	const read = joined
		? joined.catch((error) => {
				throw new Error(`${kind} returned ${error?.response?.status ?? error?.message ?? 'an error'}`)
			})
		: batchedAppRead(url).then((batched) => batched !== undefined
				? batched.data
				: fetch(prefixUrl(url), { headers: buildHeaders() }).then((response) => {
						if (!response.ok) {
							discardResponseBody(response)
							throw new Error(`${kind} returned ${response.status}`)
						}
						return response.json()
					}))
	// A widget whose endpointSource names this url joins this read, or is served its answer.
	if (kind === 'endpoint' && !joined) {
		shareEndpointRead(url, read)
	}
	IN_FLIGHT_READS.set(url, read)
	const forget = () => {
		if (IN_FLIGHT_READS.get(url) === read) {
			IN_FLIGHT_READS.delete(url)
		}
	}
	read.then(forget, forget)
	return read
}

/**
 * Whether a source condition's resolved filter counts the same in the shared
 * counts batch as in its own list read: batchable, and no top-level `null`
 * (the list read drops it, the batch reads it as "no value").
 *
 * @param {object} filter The resolved filter.
 * @return {boolean} true when the batch's count equals the list read's total.
 * @spec openspec/specs/visible-when-reads/spec.md#requirement-a-condition-that-only-counts-shares-the-pages-counts
 */
function isCountableSourceFilter(filter) {
	return isBatchableFilter(filter) && Object.values(filter).every((value) => value !== null)
}

/**
 * Whether a widget's texts or actions name the row its condition found
 * (`{subject.<field>}` / `@subject.<field>`). Only then does its condition
 * need that row; a condition that only counts can share the page's counts.
 *
 * @param {object|null|undefined} def The widget definition (or its content).
 * @return {boolean} true when the widget names its condition's subject.
 * @spec openspec/specs/visible-when-reads/spec.md#requirement-a-condition-that-only-counts-shares-the-pages-counts
 */
export function namesConditionSubject(def) {
	if (!def || typeof def !== 'object') {
		return false
	}
	let text
	try {
		text = JSON.stringify(def) || ''
	} catch {
		return true
	}
	return text.includes('{subject.') || text.includes('@subject.')
}

/**
 * Resolve the condition's left-hand value from its endpoint / OpenRegister
 * source / local object context (see the module docblock for the three
 * modes). Throws on unusable conditions and failed fetches — callers that
 * want the fail-safe boolean use {@link evaluateVisibleWhen}.
 *
 * An `endpoint` may name the page's record (`@objectId`, `@object.<field>`),
 * and its whole answer is the row a `sink` receives. A `source` may carry `order` (`{ field: "asc" | "desc" }`), so "the first
 * row" is the first of an ordered query, and `extend` (OpenRegister
 * `_extend[]` names) to inline the row's related objects. A caller that wants that row, not
 * just the value, passes `sink`: the first result is written to `sink.row`.
 *
 * @param {{endpoint?: string, source?: {register: string, schema: string, filter?: object, order?: object}, field?: string}} cond The visibleWhen condition.
 * @param {{objectId?: (string|number), object?: object, workspace?: object, config?: object}} [ctx] The caller's token / object context.
 * @param {{row?: object}} [sink] Receives the first result of a `source` query as `row`.
 * @return {Promise<unknown>} The value `field` points at.
 * @spec openspec/specs/start-here-banner/spec.md#requirement-a-banner-can-name-the-first-row-of-a-query
 * @spec openspec/specs/visible-when-reads/spec.md#requirement-an-endpoint-condition-waits-for-the-record-fields-it-names
 */
export async function readVisibleWhenValue(cond, ctx, sink) {
	if (cond.endpoint) {
		// `@objectId` / `@object.<field>` name the record the condition sits on;
		// without that record there is nothing to ask about.
		if (/@object(Id|\.)/.test(cond.endpoint) && (ctx?.objectId === undefined || ctx?.objectId === null || ctx?.objectId === '')) {
			throw new Error('endpoint names the record, and there is none')
		}
		// A record field the URL names that is not there yet (the record is still
		// loading) would send a half-built URL such as `/case-types//terms`.
		for (const [, field] of cond.endpoint.matchAll(/@object\.([A-Za-z0-9_]+)/g)) {
			const value = ctx?.object?.[field]
			if (value === undefined || value === null || value === '') {
				throw new Error(`endpoint names the record's ${field}, and it has none`)
			}
		}
		// A url that names no record answers the same before and after the
		// record loads, so it is remembered apart from the record's reads.
		const recordFree = !/@object(Id|\.)/.test(cond.endpoint) && ctx?.recordFreeReads instanceof Map
		const data = await rememberedRead(recordFree ? { remoteReads: ctx.recordFreeReads } : ctx, interpolateUrlTokens(cond.endpoint, ctx), 'endpoint')
		if (sink && typeof sink === 'object') {
			sink.row = data && typeof data === 'object' && !Array.isArray(data) ? data : undefined
		}
		return readVisibleWhenPath(data, cond.field)
	}
	const src = cond.source
	if (src && src.register && src.schema) {
		const filter = resolveFilterTokens(src.filter || {}, ctx)
		const order = {}
		for (const [field, dir] of Object.entries(src.order && typeof src.order === 'object' ? src.order : {})) {
			order[`_order[${field}]`] = dir === 'desc' ? 'desc' : 'asc'
		}
		// `extend` inlines related objects on the row (`_extend[]`), so the
		// subject can name its type rather than its type's id.
		const extend = Array.isArray(src.extend) ? { _extend: src.extend.filter((name) => typeof name === 'string' && name !== '') } : {}
		const countable = isCountableSourceFilter(filter)
		// Only the total wanted: ask it through the page's shared counts batch,
		// so a KPI tile or menu badge counting the same list shares the request.
		if (countable && (!cond.field || cond.field === '@total') && !(sink && typeof sink === 'object')) {
			const count = await batchedListCount(src.register, src.schema, filter)
			if (typeof count === 'number') {
				return count
			}
		}
		const qs = buildQueryString({ ...filter, ...order, ...extend, _limit: 1 })
		const read = rememberedRead(ctx, `/apps/openregister/api/objects/${src.register}/${src.schema}${qs}`, 'source')
		if (countable) {
			// While this read is out, a count of the same list takes its total.
			trackCounts(
				[countKey(src.register, src.schema, countFilterParams(filter))],
				read.then((body) => [body && typeof body.total === 'number' ? body.total : undefined]),
			)
		}
		const data = await read
		const first = Array.isArray(data.results) ? data.results[0] : data
		if (sink && typeof sink === 'object') {
			sink.row = first && typeof first === 'object' ? first : undefined
		}
		if (!cond.field || cond.field === '@total') {
			return data.total ?? (Array.isArray(data.results) ? data.results.length : 0)
		}
		return readVisibleWhenPath(first, cond.field)
	}
	// `@context.<name>.<path>` reads the records the page's conditions name
	// (a detail page's case type), which the object context carries apart
	// from the record.
	if (cond.field && String(cond.field).startsWith('@context.') && ctx && ctx.context && typeof ctx.context === 'object') {
		return readVisibleWhenPath({ '@context': ctx.context }, cond.field)
	}
	// Local mode (Wave 3): evaluate against the caller's object context.
	if (cond.field && ctx && ctx.object && typeof ctx.object === 'object') {
		return readVisibleWhenPath(ctx.object, cond.field)
	}
	throw new Error('visibleWhen needs an endpoint, a source, or a field on the object context')
}

/**
 * Whether a condition composes others through `all` or `any`.
 *
 * @param {object} cond The condition.
 * @return {boolean} True for a composition.
 * @spec exclude helper of evaluateWidgetConditions, no behaviour of its own
 */
export function isComposition(cond) {
	return Array.isArray(cond.all) === true || Array.isArray(cond.any) === true
}

/**
 * The parts of a composition. Reads the key that IS an array: a malformed
 * `{ all: {}, any: [] }` is a composition on `any`, and `cond.all ?? cond.any`
 * would hand the object to `.map`.
 *
 * @param {object} cond The composition.
 * @return {Array<object>} Its parts.
 */
function compositionParts(cond) {
	return Array.isArray(cond.all) === true ? cond.all : cond.any
}

/**
 * Whether a composition's results add up to true.
 *
 * @param {object} cond The composition.
 * @param {Array<boolean>} results One result per part.
 * @return {boolean} Every result for `all`, some result for `any`.
 */
function compositionHolds(cond, results) {
	return Array.isArray(cond.all) === true ? results.every(Boolean) : results.some(Boolean)
}

/**
 * Evaluate a composition; a malformed one hides the element.
 *
 * @param {object} cond The composition.
 * @param {object} [ctx] The caller's context.
 * @return {Promise<boolean>} Whether it holds.
 */
async function evaluateComposition(cond, ctx) {
	try {
		return compositionHolds(cond, await Promise.all(compositionParts(cond).map((part) => evaluateVisibleWhen(part, ctx))))
	} catch {
		return markUndecided(ctx)
	}
}

/**
 * Evaluate a composition synchronously. A malformed one hides the one element,
 * rather than throwing out of the computed that calls it and taking the render
 * with it.
 *
 * @param {object} cond The composition.
 * @param {object} data The live data object.
 * @param {object} [probe] The caller's probe, told when a part cannot be decided.
 * @return {boolean} Whether it holds.
 */
function evaluateCompositionLocal(cond, data, probe) {
	try {
		return compositionHolds(cond, compositionParts(cond).map((part) => evaluateLocal(part, data, probe)))
	} catch {
		return markUndecided(probe)
	}
}

/**
 * Whether a condition negates another: `{ not: <condition> }`.
 *
 * @param {object} cond The condition.
 * @return {boolean} True for a negation.
 * @spec openspec/changes/visible-when-not/specs/visible-when-reader-groups/spec.md#requirement-a-visiblewhen-condition-can-be-negated
 */
export function isNegation(cond) {
	return cond !== null && typeof cond === 'object' && !Array.isArray(cond) && Object.hasOwn(cond, 'not')
}

/**
 * Tell the caller's probe that a condition could not be decided (still
 * loading, failed, malformed). Only a negation listens: without it an
 * undecided condition is simply false.
 *
 * @param {object} [probe] The caller's context or probe.
 * @return {false} Always false, so a caller can `return markUndecided(ctx)`.
 */
function markUndecided(probe) {
	if (probe && typeof probe.onUndecided === 'function') {
		probe.onUndecided()
	}
	return false
}

/**
 * Whether the reader's groups are not known yet or could not be read, for a
 * condition that lists `readerGroups`.
 *
 * @param {object} cond The condition.
 * @param {string[]|null} groups The reader's groups, null while loading.
 * @return {boolean} True when the groups cannot decide the condition.
 */
function groupsUndecided(cond, groups) {
	return Array.isArray(cond.readerGroups) === true && (groups === null || currentUserGroupsFailed())
}

/**
 * A probe for the condition inside a `not`: it passes errors and undecided
 * marks on to the caller's own context, and records that one happened.
 *
 * @param {object} [ctx] The caller's context.
 * @return {{probe: object, state: {undecided: boolean}}} The probe and what it saw.
 */
function negationProbe(ctx) {
	const state = { undecided: false }
	const probe = {
		...(ctx && typeof ctx === 'object' ? ctx : {}),
		onError(error, part) {
			state.undecided = true
			if (ctx && typeof ctx.onError === 'function') {
				ctx.onError(error, part)
			}
		},
		onUndecided() {
			state.undecided = true
		},
	}
	return { probe, state }
}

/**
 * Whether the inner condition of a negation is a usable condition object.
 *
 * @param {object} cond The negation.
 * @return {boolean} True when `not` holds a condition object.
 */
function hasNegatedCondition(cond) {
	return cond.not !== null && typeof cond.not === 'object' && !Array.isArray(cond.not)
}

/**
 * Evaluate a negation: true only when the inner condition was decided false.
 *
 * @param {object} cond The negation.
 * @param {object} [ctx] The caller's context.
 * @return {Promise<boolean>} Whether the guarded element should show.
 * @spec openspec/changes/visible-when-not/specs/visible-when-reader-groups/spec.md#requirement-a-visiblewhen-condition-can-be-negated
 */
async function evaluateNegation(cond, ctx) {
	if (!hasNegatedCondition(cond)) {
		return markUndecided(ctx)
	}
	const { probe, state } = negationProbe(ctx)
	const held = await evaluateVisibleWhen(cond.not, probe)
	if (state.undecided) {
		return markUndecided(ctx)
	}
	return !held
}

/**
 * Evaluate a negation synchronously against a plain data object.
 *
 * @param {object} cond The negation.
 * @param {object} data The live data object.
 * @param {object} [probe] The caller's probe.
 * @return {boolean} Whether the guarded element should show.
 * @spec openspec/changes/visible-when-not/specs/visible-when-reader-groups/spec.md#requirement-a-visiblewhen-condition-can-be-negated
 */
function evaluateNegationLocal(cond, data, probe) {
	if (!hasNegatedCondition(cond)) {
		return markUndecided(probe)
	}
	const inner = negationProbe(probe)
	const held = evaluateLocal(cond.not, data, inner.probe)
	if (inner.state.undecided) {
		return markUndecided(probe)
	}
	return !held
}

/**
 * The `readerGroups` precondition: false when the reader is in none of the
 * groups, true when the groups are the whole condition, null when the rest of
 * the condition decides.
 *
 * @param {object} cond The condition.
 * @param {string[]|null} groups The reader's groups, null without `readerGroups`.
 * @return {boolean|null} The verdict, null for none.
 * @spec openspec/specs/visible-when-reader-groups/spec.md#requirement-a-visiblewhen-condition-can-require-the-reader-to-be-in-a-group
 */
function readerGroupsVerdict(cond, groups) {
	if (Array.isArray(cond.readerGroups) !== true) {
		return null
	}
	if (!readerInGroups(cond.readerGroups, groups)) {
		return false
	}
	return isReaderGroupsOnly(cond) ? true : null
}

/**
 * The `feature` precondition: false while the named feature toggle is off.
 *
 * @param {object} cond The condition.
 * @return {boolean}
 * @spec openspec/specs/feature-toggles/spec.md#requirement-a-page-widget-or-action-can-follow-a-feature-toggle
 */
function featureVerdict(cond) {
	return !(typeof cond.feature === 'string' && cond.feature !== '' && !featureEnabled(cond.feature))
}

/**
 * Whether `feature` is the whole condition (no other mode or precondition).
 *
 * @param {object} cond The condition.
 * @return {boolean}
 */
function isFeatureOnly(cond) {
	return typeof cond.feature === 'string' && cond.feature !== ''
		&& !cond.field && !cond.endpoint && !cond.source && !cond.appInstalled && !Array.isArray(cond.readerGroups) && !cond.workspace
}

/**
 * Evaluate a visibleWhen condition to a boolean, FAIL-SAFE: any error
 * (fetch failure, unusable condition, missing context) resolves `false`.
 * A `null` / `undefined` condition resolves `true` (no condition = always
 * visible) so callers can pass the raw config value straight through.
 *
 * @param {{endpoint?: string, source?: object, field?: string, op?: string, value?: unknown}|null} cond The condition (or null).
 * @param {{objectId?: (string|number), object?: object, workspace?: object, config?: object}} [ctx] The caller's token / object context.
 * @return {Promise<boolean>} Whether the guarded element should show.
 * @spec openspec/specs/visible-when-reader-groups/spec.md#requirement-a-visiblewhen-condition-can-require-the-reader-to-be-in-a-group
 */
export async function evaluateVisibleWhen(cond, ctx) {
	if (!cond) {
		return true
	}
	// `all` / `any` compose conditions, so a gate can be more than one fact.
	// Without it a claim button could say "not closed" OR "nobody holds it",
	// never both, and the weaker of the two is the one that ships.
	if (isComposition(cond)) {
		return evaluateComposition(cond, ctx)
	}
	if (isNegation(cond)) {
		return evaluateNegation(cond, ctx)
	}
	if (hasExpression(cond)) {
		return markUndecided(ctx)
	}
	if (!featureVerdict(cond)) {
		return false
	}
	if (isFeatureOnly(cond)) {
		return true
	}
	const loadedGroups = Array.isArray(cond.readerGroups) === true ? await loadCurrentUserGroups() : null
	if (groupsUndecided(cond, loadedGroups)) {
		return markUndecided(ctx)
	}
	const groupsVerdict = readerGroupsVerdict(cond, loadedGroups)
	if (groupsVerdict !== null) {
		return groupsVerdict
	}
	if (isWorkspaceCondition(cond)) {
		return evaluateWorkspaceCondition(cond, ctx && ctx.workspace)
	}
	try {
		// `appInstalled` is checked FIRST and on its own: it answers "is the app
		// that backs this action even here", which has to settle before any of
		// the other modes are worth evaluating. The menu's `visibleIf` already
		// spoke this word, and `visibleWhen` did not, so a manifest author who
		// wrote `{ appInstalled: "humaniq" }` here got a condition with no
		// `field` — which the local mode rejects as malformed and hides. The
		// button then never appeared, and nothing said why.
		if (typeof cond.appInstalled === 'string' && cond.appInstalled !== '') {
			if (!isAppInstalled(cond.appInstalled)) {
				return false
			}
			// `appInstalled` on its own IS the whole condition. Combined with a
			// field/endpoint/source it acts as a precondition, and evaluation
			// falls through to that.
			if (!cond.field && !cond.endpoint && !cond.source) {
				return true
			}
		}
		const actual = await readVisibleWhenValue(cond, ctx)
		return compareVisibleWhen(actual, cond.op || 'eq', cond.value, ctx)
	} catch (error) {
		// Still false; `ctx.onError` lets a caller (a journey run) record why.
		if (ctx && typeof ctx.onError === 'function') {
			ctx.onError(error, cond)
		}
		return false
	}
}

/**
 * Evaluate a LOCAL-mode visibleWhen condition synchronously against a
 * plain data object (`CnFormPage`'s live `formData`). No fetch, no
 * promise — pure composition of {@link readVisibleWhenPath} and
 * {@link compareVisibleWhen}, so it is safe to call on every keystroke.
 *
 * A nullish condition resolves `true` (no condition = always visible),
 * mirroring {@link evaluateVisibleWhen}'s fail-safe posture. A malformed
 * condition — not a plain object, missing `field`, or declaring
 * `endpoint` / `source` (those are NOT local-mode conditions) — resolves
 * `false` (hidden).
 *
 * @param {{field?: string, op?: string, value?: unknown}|null} cond The LOCAL visibleWhen condition (or null).
 * @param {object} data The live data object `field` dot-paths into (e.g. formData).
 * @return {boolean} Whether the guarded element should show.
 * @spec openspec/specs/visible-when-reader-groups/spec.md#requirement-a-visiblewhen-condition-can-require-the-reader-to-be-in-a-group
 */
export function evaluateVisibleWhenLocal(cond, data) {
	return evaluateLocal(cond, data, undefined)
}

/**
 * {@link evaluateVisibleWhenLocal}, telling `probe` when a condition cannot be
 * decided, so a `not` around it keeps the element hidden.
 *
 * @param {object|null} cond The LOCAL visibleWhen condition (or null).
 * @param {object} data The live data object.
 * @param {object} [probe] Told through `onUndecided()`.
 * @return {boolean} Whether the guarded element should show.
 */
function evaluateLocal(cond, data, probe) {
	if (cond === null || cond === undefined) {
		return true
	}
	if (typeof cond !== 'object' || Array.isArray(cond)) {
		return markUndecided(probe)
	}
	if (isComposition(cond)) {
		return evaluateCompositionLocal(cond, data, probe)
	}
	if (isNegation(cond)) {
		return evaluateNegationLocal(cond, data, probe)
	}
	if (cond.endpoint || cond.source) {
		return markUndecided(probe)
	}
	// An `expression` is answered only by the page's sandboxed evaluator
	// (CnFormPage); never in the page, so here it hides (sandboxed-code-frame D9).
	if (hasExpression(cond)) {
		return markUndecided(probe)
	}
	if (!featureVerdict(cond)) {
		return false
	}
	if (isFeatureOnly(cond)) {
		return true
	}
	// The peek is reactive: a computed that reads it re-runs when the groups arrive.
	const peekedGroups = Array.isArray(cond.readerGroups) === true ? peekCurrentUserGroups() : null
	if (groupsUndecided(cond, peekedGroups)) {
		return markUndecided(probe)
	}
	const groupsVerdict = readerGroupsVerdict(cond, peekedGroups)
	if (groupsVerdict !== null) {
		return groupsVerdict
	}
	if (typeof cond.appInstalled === 'string' && cond.appInstalled !== '') {
		if (!isAppInstalled(cond.appInstalled)) {
			return false
		}
		if (!cond.field) {
			return true
		}
	}
	if (typeof cond.field !== 'string' || cond.field.length === 0) {
		return markUndecided(probe)
	}
	try {
		const actual = readVisibleWhenPath(data, cond.field)
		// The row / form record IS the object context here, so `@object.<field>`
		// on the right-hand side compares one field against another instead of
		// against the literal token string.
		return compareVisibleWhen(actual, cond.op || 'eq', cond.value, { object: data })
	} catch {
		return markUndecided(probe)
	}
}

/**
 * Split a row action's `visibleWhen` into the part each row decides and the
 * part the page asks once. A condition the row can decide is all local; an
 * `all` list is split entry by entry; anything else (an endpoint, a source,
 * an `any` that mixes them) is asked once for the page.
 *
 * @param {object|null|undefined} cond The condition.
 * @return {{local: object|null, page: object|null}} The row part and the page part; null where there is none.
 * @spec openspec/changes/row-action-endpoint-visibility/specs/index-page/spec.md#requirement-a-row-action-can-be-hidden-on-an-endpoints-answer
 */
export function splitRowVisibleWhen(cond) {
	if (cond === null || cond === undefined) {
		return { local: null, page: null }
	}
	if (isLocallyDecidableVisibleWhen(cond)) {
		return { local: cond, page: null }
	}
	if (cond && typeof cond === 'object' && Array.isArray(cond.all) && !Array.isArray(cond.any)) {
		const local = cond.all.filter((part) => isLocallyDecidableVisibleWhen(part))
		const page = cond.all.filter((part) => !isLocallyDecidableVisibleWhen(part))
		const join = (parts) => {
			if (parts.length === 0) {
				return null
			}
			return parts.length === 1 ? parts[0] : { all: parts }
		}
		return { local: join(local), page: join(page) }
	}
	return { local: null, page: cond }
}

/**
 * Whether {@link evaluateVisibleWhenLocal} can actually DECIDE a condition.
 *
 * It answers `false` to anything naming an `endpoint` or a `source`, because it
 * cannot fetch. That is right for a form field, where an undecidable gate should
 * hide — and wrong for a surface that had no gate at all before, which would
 * simply lose the element. Callers in the second group check this first and skip
 * the gate when it returns `false`.
 *
 * @param {object|null} cond The condition (or null).
 * @return {boolean} True when every leaf is a local `field` / `appInstalled` / `readerGroups` check.
 */
export function isLocallyDecidableVisibleWhen(cond) {
	if (cond === null || cond === undefined) {
		return true
	}
	if (typeof cond !== 'object' || Array.isArray(cond)) {
		return false
	}
	if (Array.isArray(cond.all) === true || Array.isArray(cond.any) === true) {
		const parts = Array.isArray(cond.all) === true ? cond.all : cond.any
		return parts.every((part) => isLocallyDecidableVisibleWhen(part))
	}
	if (isNegation(cond)) {
		return hasNegatedCondition(cond) && isLocallyDecidableVisibleWhen(cond.not)
	}
	return !cond.endpoint && !cond.source
}
