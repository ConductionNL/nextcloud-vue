/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * batchedAppReads: an app's own API reads that start together share ONE request.
 *
 * A detail page mounts many widgets at once, and each reads its own source from
 * the app's API: one GET per widget, each a round trip into the same php-fpm
 * pool. An app that serves a batch-read endpoint opts in with
 * {@link configureAppReadBatching}. Every GET of that app's `/apps/<app>/api/`
 * paths asked through {@link batchedAppRead} in the same task is then collected
 * and, when there are two or more, sent as ONE `POST <endpoint>` with body
 * `{ reads: [path, ...] }`. The endpoint answers `{ results: [{ status, body }] }`
 * in the same order.
 *
 * Each caller gets `{ data }` when its entry answered 2xx. A read that is alone
 * in its task, a read of an app that did not opt in, an entry that answered
 * anything else, and every read of a batch that failed resolve to `undefined`:
 * the caller then reads the path its own way, as before, so its error handling
 * and status codes are exactly what they were.
 *
 * @module utils/batchedAppReads
 * @spec openspec/changes/app-api-reads-in-one-request/specs/app-api-reads/spec.md#requirement-an-apps-api-reads-in-one-task-go-out-as-one-request
 */

import { buildHeaders, buildQueryString, prefixUrl } from './headers.js'

/** App id → its batch-read endpoint (app-absolute path). */
const endpoints = new Map()

/** Reads collected in the current task, per endpoint. */
let pending = null

/** The most paths one batch carries; the rest go in the next batch. */
export const MAX_BATCH_READS = 25

/**
 * Opt an app into batched reads of its own API, or out again.
 *
 * @param {object} config The app and its batch endpoint.
 * @param {string} config.app The app id, e.g. `dossiq`.
 * @param {string|null} [config.endpoint] App-absolute path of its batch-read endpoint, e.g. `/apps/dossiq/api/batch-reads`; null or empty opts the app out.
 * @return {void}
 * @spec openspec/changes/app-api-reads-in-one-request/specs/app-api-reads/spec.md#requirement-an-app-that-did-not-opt-in-reads-as-before
 */
export function configureAppReadBatching({ app, endpoint = null } = {}) {
	if (typeof app !== 'string' || app === '') {
		throw new Error('configureAppReadBatching: `app` is required.')
	}
	if (typeof endpoint === 'string' && endpoint !== '') {
		endpoints.set(app, endpoint)
		return
	}
	endpoints.delete(app)
}

/**
 * The app-absolute path of a read and the app it belongs to, when that app opted in.
 *
 * Accepts an app-relative path (`/apps/x/api/...`) or one already prefixed by
 * `generateUrl` (`/index.php/apps/x/api/...`, with or without a web root). A
 * URL with a scheme or host is never batched.
 *
 * @param {string} url The URL as the caller would GET it.
 * @return {{app: string, path: string}|null} The app and path, or null when it cannot be batched.
 */
export function batchablePath(url) {
	if (typeof url !== 'string' || /^[a-z][a-z0-9+.-]*:|^\/\//i.test(url)) {
		return null
	}
	const match = /\/apps\/([a-z0-9_]+)\/api\//i.exec(url)
	if (match === null || !endpoints.has(match[1])) {
		return null
	}
	const path = url.slice(match.index)
	return path === endpoints.get(match[1]) ? null : { app: match[1], path }
}

/**
 * Send one app's collected reads, and settle each caller.
 *
 * @param {string} endpoint The app's batch endpoint.
 * @param {Array<{path: string, resolve: Function}>} batch The collected reads.
 * @return {Promise<void>}
 */
async function flush(endpoint, batch) {
	const paths = [...new Set(batch.map(({ path }) => path))]
	if (paths.length < 2) {
		batch.forEach(({ resolve }) => resolve(undefined))
		return
	}
	let results = null
	try {
		const response = await fetch(prefixUrl(endpoint), {
			method: 'POST',
			headers: buildHeaders(),
			body: JSON.stringify({ reads: paths }),
		})
		if (response.ok) {
			const data = await response.json()
			if (data && Array.isArray(data.results) && data.results.length === paths.length) {
				results = data.results
			}
		}
	} catch {
		results = null
	}
	batch.forEach(({ path, resolve }) => {
		const result = results === null ? null : results[paths.indexOf(path)]
		const ok = result && typeof result.status === 'number' && result.status >= 200 && result.status < 300
		resolve(ok ? { data: result.body ?? null } : undefined)
	})
}

/**
 * Split the collected reads per app and into batches of at most MAX_BATCH_READS paths.
 *
 * @param {Array<{app: string, path: string, resolve: Function}>} collected The reads of one task.
 * @return {void}
 */
function flushAll(collected) {
	const perApp = new Map()
	collected.forEach((read) => {
		if (!perApp.has(read.app)) {
			perApp.set(read.app, [])
		}
		perApp.get(read.app).push(read)
	})
	perApp.forEach((reads, app) => {
		const endpoint = endpoints.get(app)
		if (!endpoint) {
			reads.forEach(({ resolve }) => resolve(undefined))
			return
		}
		const order = [...new Set(reads.map(({ path }) => path))]
		for (let start = 0; start < order.length; start += MAX_BATCH_READS) {
			const slice = new Set(order.slice(start, start + MAX_BATCH_READS))
			flush(endpoint, reads.filter(({ path }) => slice.has(path)))
		}
	})
}

/**
 * Read a GET of an opted-in app's API through the shared batch of this task.
 *
 * @param {string} url The URL the caller would GET (app-relative, or prefixed by `generateUrl`).
 * @param {object} [params] Query parameters the caller would send; appended to the path.
 * @return {Promise<{data: unknown}|undefined>} The body when the batch answered 2xx for it, else undefined: the caller reads it itself.
 * @spec openspec/changes/app-api-reads-in-one-request/specs/app-api-reads/spec.md#requirement-a-lone-read-or-a-failed-batch-falls-back-to-its-own-get
 */
export function batchedAppRead(url, params) {
	const target = batchablePath(url)
	if (target === null) {
		return Promise.resolve(undefined)
	}
	const query = params && typeof params === 'object' && Object.keys(params).length > 0 ? buildQueryString(params) : ''
	const path = `${target.path}${query && target.path.includes('?') ? `&${query.replace(/^\?/, '')}` : query}`
	return new Promise((resolve) => {
		if (pending === null) {
			pending = []
			setTimeout(() => {
				const collected = pending
				pending = null
				flushAll(collected)
			}, 0)
		}
		pending.push({ app: target.app, path, resolve })
	})
}

/**
 * Forget every opt-in and pending read (tests).
 *
 * @return {void}
 */
export function resetAppReadBatching() {
	endpoints.clear()
	pending = null
}
