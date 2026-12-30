/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * batchedObjectReads: the OpenRegister object list reads a page asks together share ONE request.
 *
 * A dashboard asks OpenRegister one object list per widget
 * (`GET /api/objects/{register}/{schema}?_limit=3&...`), each its own request
 * into the same php-fpm pool: the dossiq Dashboard fires ten of them in one
 * wave, each 350-820 ms in the page while the same read inside one PHP
 * process takes 2-24 ms. Every such GET sent through the app's
 * `@nextcloud/axios` client in the same task is collected and, when there are
 * two or more and the instance's OpenRegister advertises the batch
 * (`openregister.platform.objectReadBatch`), sent as ONE
 * `POST /api/objects/reads`, each read carrying the query string its GET
 * would send. OpenRegister answers each read through the same `index()`
 * action, as the same caller, so the caller gets the same body. Reads are
 * grouped by the parameters OpenRegister reads below that action
 * ({@link REQUEST_READ_PARAMS}, `_lang` above all): each group is its own
 * batch request carrying those values in its URL.
 *
 * A read that is alone, carries a header of its own (other than the ones the
 * batch request carries too), has an abort signal or a non-JSON response
 * type, is answered by the batch with a status the GET could answer
 * differently (a read the batch sends back with `batchable: false`, an
 * authentication, request-token or rate-limit answer, a server error), every
 * read of a batch that fails, and every read on an OpenRegister without the
 * batch go out as their own GET, exactly as before, so their errors are the
 * GET's errors. A read the batch refuses with a final status
 * ({@link FINAL_REFUSALS}: not found, forbidden, bad request, gone) is that
 * GET's answer already, so the caller gets it as the GET's error without
 * sending the GET again.
 *
 * Installed on the app's client by {@link applyOpenRegisterReadBatching}
 * (registerTranslations() calls it). It sets a per-request axios adapter, so
 * every other request is untouched.
 *
 * @module utils/batchedObjectReads
 * @spec openspec/specs/object-list-reads/spec.md#requirement-object-list-reads-asked-together-go-out-as-one-request
 */

import { getCapabilities } from '@nextcloud/capabilities'
import { isPublicTransport } from './cnTransport.js'
import { buildHeaders, prefixUrl } from './headers.js'

/**
 * A list read's path: `/apps/openregister/api[/v1]/objects/{register}/{schema}`, nothing after it.
 *
 * @type {RegExp}
 */
export const LIST_READ_PATH = /\/apps\/openregister\/api\/(?:v1\/)?objects\/([^/?#]+)\/([^/?#]+)\/?$/

/**
 * Path segments that name an action, not a schema: `/objects/{register}/{segment}` reads of these are not lists.
 *
 * `available-actions` and `stats` are OpenRegister's two other two-segment
 * GETs (`/objects/{id}/available-actions`, `/objects/vectorize/stats`). Read as
 * a list of schema `available-actions` in register `{id}`, the lifecycle read
 * went into the batch, never reached OpenRegister's own route, and the stages
 * widget drew every stage ahead as unreachable.
 *
 * @type {string[]}
 */
const NOT_A_SCHEMA = ['reads', 'counts', 'aggregations', 'batch', 'available-actions', 'stats']

/**
 * Statuses a batched read can be refused with that its own GET would answer
 * the same: OpenRegister answers each read through index() as the same
 * caller, with its middlewares. Sending the GET again only repeats the
 * refusal a wave later (a board widget on a register that is not installed).
 *
 * @type {number[]}
 */
export const FINAL_REFUSALS = [400, 403, 404, 410]

/**
 * Whether a batch result is the read's answer: a 2xx, or a final refusal
 * the batch did not mark `batchable: false`.
 *
 * @param {object} result One entry of the batch answer's `results`.
 * @return {boolean} True when the caller can take it as its GET's answer.
 * @spec openspec/specs/object-list-reads/spec.md#requirement-a-read-the-batch-refuses-for-good-is-not-sent-again
 */
export function isFinalBatchAnswer(result) {
	if (!result || typeof result.status !== 'number') {
		return false
	}
	if (result.status >= 200 && result.status < 300) {
		return true
	}
	const unbatchable = result.batchable === false || (result.data && typeof result.data === 'object' && result.data.batchable === false)
	return FINAL_REFUSALS.includes(result.status) && !unbatchable
}

/**
 * Request headers the batch request carries itself (or that do not change a read's answer).
 *
 * @type {string[]}
 */
const CARRIED_HEADERS = ['accept', 'content-type', 'requesttoken', 'x-requested-with', 'ocs-apirequest']

/**
 * Query parameters OpenRegister reads from the request below the list action.
 *
 * The batch request is what that code sees, so a read carrying one is batched
 * only with reads carrying the same values, and the batch request carries
 * them itself (`POST /api/objects/reads?_lang=nl`). Every list widget sends
 * `_lang`, so without this none of them would batch.
 *
 * @type {string[]}
 */
export const REQUEST_READ_PARAMS = ['_translations', '_translationMeta', '_lang', 'language', '_purpose', '_validate', 'recurrenceOccurrences']

/**
 * Query parameters that keep a read out of the batch, sent at once as its own GET.
 *
 * OpenRegister answers a batch's reads one after another in one request.
 * The facet read (`_facets`) costs a list most of its time, which is why the
 * store sends it apart from the rows: batched, the rows would wait for it
 * (pipelinq Tickets ~50 ms later), so it keeps its own request in parallel.
 *
 * @type {string[]}
 */
export const SOLO_PARAMS = ['_facets']

let pending = null
let served

/**
 * The request-read parameters of a read's query, as the query string its batch request carries.
 *
 * A read naming one of them twice or in a bracket form cannot be carried
 * (key `!`): it goes out as its own GET.
 *
 * @param {string} query The read's query string.
 * @return {string} The batch request's query (`_lang=nl`), '' when it carries none, or '!' when it cannot be carried.
 */
export function carriedQueryOf(query) {
	const params = new URLSearchParams(query || '')
	const carried = new URLSearchParams()
	for (const name of REQUEST_READ_PARAMS) {
		const values = params.getAll(name)
		const bracketed = [...params.keys()].some((key) => key !== name && key.startsWith(name + '['))
		if (values.length > 1 || bracketed) {
			return '!'
		}
		if (values.length === 1) {
			carried.append(name, values[0])
		}
	}
	return carried.toString()
}

/**
 * Whether the instance's OpenRegister serves the object read batch. Read once
 * per page; a page without capabilities is asked again on the next call.
 *
 * @return {boolean} True when the batch may be posted.
 */
export function objectReadBatchServed() {
	// A public host has no session or request token: its reads keep their own GET.
	if (isPublicTransport()) {
		return false
	}
	if (served !== undefined) {
		return served
	}
	let capabilities
	try {
		capabilities = getCapabilities()
	} catch {
		return false
	}
	if (!capabilities || typeof capabilities !== 'object') {
		return false
	}
	served = capabilities.openregister?.platform?.objectReadBatch === true
	return served
}

/**
 * Forget what was read from the capabilities and drop a collecting batch. For tests.
 *
 * @return {void}
 */
export function resetObjectReadBatch() {
	served = undefined
	pending = null
}

/**
 * Whether every header of a read is one the batch request carries too: a
 * {@link CARRIED_HEADERS} header, or one the batch request sends itself with
 * the same value (the `Accept-Language` that {@link buildHeaders} and the
 * app's axios defaults both set to the user's language). Any other header
 * (an organisation or translation target, a bearer credential, a cache
 * validator) can change the answer, so such a read goes out as its own GET.
 *
 * @param {object|Headers} headers The request's headers (AxiosHeaders, fetch Headers or a plain object).
 * @return {boolean} True when dropping them does not change the read.
 * @spec openspec/specs/object-list-reads/spec.md#requirement-the-stores-fetch-list-reads-share-the-batch-too
 */
export function onlyCarriedHeaders(headers) {
	if (!headers || typeof headers !== 'object') {
		return true
	}
	let entries
	if (typeof headers.toJSON === 'function') {
		entries = Object.entries(headers.toJSON())
	} else if (typeof Headers !== 'undefined' && headers instanceof Headers) {
		entries = [...headers.entries()]
	} else {
		entries = Object.entries(headers)
	}
	let own = null
	for (const [name, value] of entries) {
		if (value === undefined || value === null || value === false) {
			continue
		}
		const lower = name.toLowerCase()
		if (CARRIED_HEADERS.includes(lower)) {
			if (lower === 'accept' && !/json|\*\/\*/i.test(String(value))) {
				return false
			}
			continue
		}
		if (lower === 'authorization') {
			return false
		}
		if (own === null) {
			own = Object.fromEntries(Object.entries(buildHeaders()).map(([key, val]) => [key.toLowerCase(), String(val)]))
		}
		if (!Object.hasOwn(own, lower) || own[lower] !== String(value)) {
			return false
		}
	}
	return true
}

/**
 * The batch read of an axios request config, or null when it is not a plain list GET.
 *
 * @param {object} config The axios request config (after the request interceptors).
 * @param {function(object): string} getUri Builds the request's full URI, query included (the client's `getUri`).
 * @return {{register: string, schema: string, query: string}|null} The read.
 */
export function listReadOf(config, getUri) {
	if (!config || typeof config.url !== 'string') {
		return null
	}
	if ((config.method || 'get').toLowerCase() !== 'get' || config.signal || config.cancelToken) {
		return null
	}
	if (config.responseType && config.responseType !== 'json') {
		return null
	}
	if (!onlyCarriedHeaders(config.headers)) {
		return null
	}
	let uri
	try {
		uri = getUri(config)
	} catch {
		return null
	}
	if (typeof uri !== 'string') {
		return null
	}
	const queryAt = uri.indexOf('?')
	const path = (queryAt === -1 ? uri : uri.slice(0, queryAt)).split('#')[0]
	const match = path.match(LIST_READ_PATH)
	if (!match || NOT_A_SCHEMA.includes(match[2])) {
		return null
	}
	let register
	let schema
	try {
		register = decodeURIComponent(match[1])
		schema = decodeURIComponent(match[2])
	} catch {
		return null
	}
	const query = queryAt === -1 ? '' : uri.slice(queryAt + 1).split('#')[0]
	const keys = [...new URLSearchParams(query).keys()]
	if (keys.some((key) => SOLO_PARAMS.some((name) => key === name || key.startsWith(name + '[')))) {
		return null
	}
	return { register, schema, query }
}

/**
 * Send one collected batch, and settle each caller.
 *
 * @param {Array<{read: object, resolve: function(object=): void}>} batch The collected reads.
 * @return {Promise<void>}
 */
async function flush(batch) {
	const groups = new Map()
	batch.forEach((entry) => {
		const carried = carriedQueryOf(entry.read.query)
		if (!groups.has(carried)) {
			groups.set(carried, [])
		}
		groups.get(carried).push(entry)
	})
	await Promise.all([...groups.entries()].map(([carried, group]) => (
		carried === '!' ? settleAsGets(group) : flushGroup(group, carried)
	)))
}

/**
 * Tell every caller of a group to send its own GET.
 *
 * @param {Array<{resolve: function(object=): void}>} group The reads.
 * @return {void}
 */
function settleAsGets(group) {
	group.forEach(({ resolve }) => resolve(undefined))
}

/**
 * Send the reads that share their request-read parameters as one batch request.
 *
 * @param {Array<{read: object, resolve: function(object=): void}>} batch The reads of one group.
 * @param {string} carried The query string the batch request carries (`_lang=nl`, or '').
 * @return {Promise<void>}
 */
async function flushGroup(batch, carried) {
	if (batch.length < 2) {
		settleAsGets(batch)
		return
	}
	const reads = []
	const slotOf = new Map()
	const slots = batch.map(({ read }) => {
		const key = JSON.stringify(read)
		if (!slotOf.has(key)) {
			slotOf.set(key, reads.length)
			reads.push(read)
		}
		return slotOf.get(key)
	})
	let answers = null
	try {
		const path = '/apps/openregister/api/objects/reads' + (carried === '' ? '' : '?' + carried)
		const response = await fetch(prefixUrl(path), {
			method: 'POST',
			headers: buildHeaders(),
			body: JSON.stringify({ reads }),
		})
		if (response.ok) {
			const data = await response.json()
			if (data && Array.isArray(data.results) && data.results.length === reads.length) {
				answers = data.results.map((result) => (isFinalBatchAnswer(result) ? result : undefined))
			}
		}
	} catch {
		answers = null
	}
	batch.forEach(({ resolve }, index) => resolve(answers === null ? undefined : answers[slots[index]]))
}

/**
 * Ask one list read, sharing one request with the other list reads asked in the same task.
 *
 * @param {{register: string, schema: string, query: string}} read The read.
 * @return {Promise<{status: number, data: (object|Array|string|number|boolean|null), headers: object}|undefined>} The answer, or undefined when the caller must send its own GET.
 */
export function batchedObjectRead(read) {
	if (!read || !objectReadBatchServed()) {
		return Promise.resolve(undefined)
	}
	return new Promise((resolve) => {
		if (pending === null) {
			pending = []
			setTimeout(() => {
				const batch = pending
				pending = null
				flush(batch)
			}, 0)
		}
		pending.push({ read, resolve })
	})
}

/**
 * A batched read's headers as the XHR adapter would give them: lower-case names, JSON content type.
 *
 * @param {object} [headers] The read's headers from the batch answer.
 * @return {object} The headers.
 */
export function lowerCaseHeaders(headers) {
	const out = { 'content-type': 'application/json' }
	for (const [name, value] of Object.entries(headers && typeof headers === 'object' ? headers : {})) {
		out[name.toLowerCase()] = value
	}
	return out
}

/**
 * An axios adapter that answers a list GET from the batch when it can, else
 * by sending the request again through the client, unbatched.
 *
 * The fallback goes through the client itself (marked `cnObjectReadBatch:
 * false`), so the GET is sent by the client's own adapter with its own
 * interceptors, and its answer or error is the caller's.
 *
 * @param {object} client The axios client.
 * @return {function(object): Promise<object>} The adapter.
 */
export function batchingAdapter(client) {
	return async function cnObjectReadBatchAdapter(config) {
		const read = listReadOf(config, (c) => client.getUri(c))
		const answer = read === null ? undefined : await batchedObjectRead(read)
		if (answer === undefined) {
			const { adapter, ...unbatched } = config
			return client.request({ ...unbatched, adapter: config.cnDefaultAdapter, cnObjectReadBatch: false })
		}
		const response = {
			data: answer.data,
			status: answer.status,
			statusText: answer.status >= 200 && answer.status < 300 ? 'OK' : '',
			headers: lowerCaseHeaders(answer.headers),
			config,
			request: null,
		}
		const valid = typeof config.validateStatus === 'function'
			? config.validateStatus(answer.status)
			: answer.status >= 200 && answer.status < 300
		if (!valid) {
			throw refusalError(response)
		}
		return response
	}
}

/**
 * The batch read of a `fetch(url, init)` call, or null when it is not a plain list GET.
 *
 * Only a GET whose `init` holds nothing but `method` and `headers` (no
 * signal, body, cache or credentials mode of its own) is a batch read.
 *
 * @param {string} url The request URL.
 * @param {object} [init] The fetch options.
 * @return {{register: string, schema: string, query: string}|null} The read.
 * @spec openspec/specs/object-list-reads/spec.md#requirement-the-stores-fetch-list-reads-share-the-batch-too
 */
export function fetchListReadOf(url, init) {
	if (typeof url !== 'string') {
		return null
	}
	if (init !== undefined && init !== null) {
		if (typeof init !== 'object' || Object.keys(init).some((key) => key !== 'method' && key !== 'headers')) {
			return null
		}
		if (String(init.method || 'GET').toUpperCase() !== 'GET' || !onlyCarriedHeaders(init.headers)) {
			return null
		}
	}
	return listReadOf({ url, method: 'get' }, (config) => config.url)
}

/**
 * A batched read's answer as the `Response` its own GET would give.
 *
 * @param {{status: number, data: (object|Array|string|number|boolean|null), headers: object}} answer One read's batch answer.
 * @return {Response} The response.
 */
export function responseOfAnswer(answer) {
	const headers = {}
	for (const [name, value] of Object.entries(lowerCaseHeaders(answer.headers))) {
		headers[name] = Array.isArray(value) ? value.join(', ') : String(value)
	}
	const bodyless = [204, 205, 304].includes(answer.status)
	return new Response(bodyless ? null : JSON.stringify(answer.data ?? null), { status: answer.status, headers })
}

/**
 * `fetch`, except that a plain OpenRegister list GET asked in the same task
 * as others shares their one `POST /api/objects/reads`.
 *
 * The store and `cnFetch` read with `fetch`, not the app's axios client, so
 * {@link applyOpenRegisterReadBatching} never sees their reads. A read the
 * batch does not answer (alone, refused back, no batch on the instance, a
 * failed batch) is sent as its own GET, exactly as before.
 *
 * @param {string} url The request URL.
 * @param {object} [init] The fetch options.
 * @return {Promise<Response>} The response.
 * @spec openspec/specs/object-list-reads/spec.md#requirement-the-stores-fetch-list-reads-share-the-batch-too
 */
export async function fetchOrBatch(url, init) {
	const read = typeof Response === 'undefined' ? null : fetchListReadOf(url, init)
	const answer = read === null ? undefined : await batchedObjectRead(read)
	if (answer !== undefined) {
		return responseOfAnswer(answer)
	}
	return sharedGet(url, init)
}

/** Plain GETs in flight, by URL and headers. */
const getsInFlight = new Map()

/**
 * The key a plain GET shares its request under, or null when it is not one:
 * a GET whose `init` holds nothing but `method` and `headers`.
 *
 * @param {string} url The request URL.
 * @param {object} [init] The fetch options.
 * @return {string|null} The key.
 * @spec openspec/specs/object-list-reads/spec.md#requirement-an-identical-get-in-flight-is-asked-once
 */
export function sharedGetKey(url, init) {
	if (typeof url !== 'string' || typeof Response === 'undefined') {
		return null
	}
	if (init !== undefined && init !== null) {
		if (typeof init !== 'object' || Object.keys(init).some((key) => key !== 'method' && key !== 'headers')) {
			return null
		}
		if (String(init.method || 'GET').toUpperCase() !== 'GET') {
			return null
		}
		if (init.headers !== undefined && (init.headers === null || typeof init.headers !== 'object' || Array.isArray(init.headers) || (typeof Headers !== 'undefined' && init.headers instanceof Headers))) {
			return null
		}
	}
	const headers = Object.entries((init && init.headers) || {})
		.map(([name, value]) => [name.toLowerCase(), String(value)])
		.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
	return url + '\n' + JSON.stringify(headers)
}

/**
 * `fetch`, except that an identical plain GET asked while one is still in
 * flight joins it and gets its own copy of the response. A dossiq case page
 * read the case type twice in one wave: once through the store, once through
 * a widget visibility row.
 *
 * @param {string} url The request URL.
 * @param {object} [init] The fetch options.
 * @return {Promise<Response>} The response.
 * @spec openspec/specs/object-list-reads/spec.md#requirement-an-identical-get-in-flight-is-asked-once
 */
export function sharedGet(url, init) {
	const key = sharedGetKey(url, init)
	if (key === null) {
		return fetch(url, init)
	}
	let request = getsInFlight.get(key)
	if (!request) {
		request = fetch(url, init)
		getsInFlight.set(key, request)
		const forget = () => {
			if (getsInFlight.get(key) === request) {
				getsInFlight.delete(key)
			}
		}
		request.then(forget, forget)
	}
	return request.then((response) => (response && typeof response.clone === 'function' ? response.clone() : response))
}

/**
 * The error axios rejects a GET's refusal with (its `settle`), built for a
 * refusal the batch answered: same message, code and `response`, and
 * `isAxiosError`, so the caller's error handling sees the GET's error.
 *
 * @param {object} response The refused read's response.
 * @return {Error} The error.
 * @spec openspec/specs/object-list-reads/spec.md#requirement-a-read-the-batch-refuses-for-good-is-not-sent-again
 */
export function refusalError(response) {
	const error = new Error('Request failed with status code ' + response.status)
	error.name = 'AxiosError'
	error.code = response.status >= 500 ? 'ERR_BAD_RESPONSE' : 'ERR_BAD_REQUEST'
	error.isAxiosError = true
	error.config = response.config
	error.request = response.request
	error.response = response
	error.status = response.status
	error.toJSON = () => ({ message: error.message, name: error.name, code: error.code, status: error.status })
	return error
}

/**
 * Send the app's OpenRegister list GETs of one task as one batch request.
 *
 * Adds a request interceptor that gives a GET to an OpenRegister objects
 * path the batching adapter (only when the caller did not choose an adapter
 * other than the client's default). Idempotent per client.
 *
 * @param {object} client The axios client (the app's `@nextcloud/axios`).
 * @return {boolean} True when the batching is installed.
 */
export function applyOpenRegisterReadBatching(client) {
	const interceptors = client && client.interceptors && client.interceptors.request
	if (!interceptors || typeof interceptors.use !== 'function' || typeof client.getUri !== 'function') {
		return false
	}
	if (client.__cnOpenRegisterReadBatching === true) {
		return true
	}
	const adapter = batchingAdapter(client)
	interceptors.use((config) => {
		if (config && typeof config.url === 'string' && config.url.includes('/apps/openregister/api/')
			&& config.cnObjectReadBatch !== false
			&& (config.method || 'get').toLowerCase() === 'get'
			&& (typeof config.adapter !== 'function' || config.adapter === client.defaults?.adapter)) {
			config.cnDefaultAdapter = config.adapter
			config.adapter = adapter
		}
		return config
	})
	Object.defineProperty(client, '__cnOpenRegisterReadBatching', { value: true, enumerable: false })
	return true
}
