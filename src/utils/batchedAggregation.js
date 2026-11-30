/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * batchedAggregation: the aggregation reads a page asks together share ONE request.
 *
 * A dashboard asked OpenRegister one aggregation per tile and chart
 * (`/value`, `/grouped`, `/timeseries`), each its own request into the same
 * php-fpm pool (an integriq Dashboard: 16 of them, 120-320 ms each). Every
 * aggregation read asked through {@link getAggregation} in the same task is
 * collected and, when there are two or more and the instance's OpenRegister
 * advertises the batch (`openregister.platform.aggregationBatch`), sent as ONE
 * `POST /api/objects/aggregations/batch`, each read carrying the query string
 * its GET would send. OpenRegister answers each read through the action its
 * GET reaches, so the answer is the same body.
 *
 * A read that is alone, a read whose parameters are not plain scalars, a read
 * the batch did not answer with a 2xx, every read of a batch that fails, and
 * every read on an OpenRegister without the batch go out as their own GET,
 * exactly as before.
 *
 * @module utils/batchedAggregation
 * @spec openspec/changes/aggregation-reads-in-one-request/specs/aggregation-reads/spec.md#requirement-aggregation-reads-asked-together-go-out-as-one-request
 */

import { getCapabilities } from '@nextcloud/capabilities'
import { buildHeaders, prefixUrl } from './headers.js'

/**
 * The aggregation actions a batch read may name.
 *
 * @type {string[]}
 */
export const AGGREGATION_KINDS = ['value', 'grouped', 'timeseries']

let pending = null
let served

/**
 * Whether the instance's OpenRegister serves the aggregation batch. Read once
 * per page; a page without capabilities is asked again on the next call.
 *
 * @return {boolean} True when the batch may be posted.
 */
export function aggregationBatchServed() {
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
	served = capabilities.openregister?.platform?.aggregationBatch === true
	return served
}

/**
 * Forget what was read from the capabilities. For tests.
 *
 * @return {void}
 */
export function resetAggregationBatch() {
	served = undefined
	pending = null
}

/**
 * The query string a read's GET would send, or null when its parameters are
 * not all plain scalars (a list would need axios's own `key[]` spelling).
 * Null and undefined values are left out, as axios leaves them out.
 *
 * @param {object} params The GET parameters.
 * @return {string|null} The query string, or null when the read cannot be batched.
 */
export function aggregationQueryString(params) {
	if (!params || typeof params !== 'object' || Array.isArray(params)) {
		return params === undefined || params === null ? '' : null
	}
	const search = new URLSearchParams()
	for (const [key, value] of Object.entries(params)) {
		if (value === null || value === undefined) {
			continue
		}
		if (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean') {
			return null
		}
		search.append(key, String(value))
	}
	return search.toString()
}

/**
 * Send one collected batch, and settle each caller.
 *
 * @param {Array<{read: object, resolve: function(object=): void}>} batch The collected reads.
 * @return {Promise<void>}
 */
async function flush(batch) {
	if (batch.length < 2) {
		batch.forEach(({ resolve }) => resolve(undefined))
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
		const response = await fetch(prefixUrl('/apps/openregister/api/objects/aggregations/batch'), {
			method: 'POST',
			headers: buildHeaders(),
			body: JSON.stringify({ reads }),
		})
		if (response.ok) {
			const data = await response.json()
			if (data && Array.isArray(data.results) && data.results.length === reads.length) {
				answers = data.results.map((result) => (
					result && typeof result.status === 'number' && result.status >= 200 && result.status < 300
						? { data: result.data, status: result.status }
						: undefined
				))
			}
		}
	} catch {
		answers = null
	}
	batch.forEach(({ resolve }, index) => resolve(answers === null ? undefined : answers[slots[index]]))
}

/**
 * Ask one aggregation read, sharing one request with the other reads asked
 * in the same task.
 *
 * @param {string} kind value | grouped | timeseries.
 * @param {string|number} register The register (slug or id).
 * @param {string|number} schema The schema (slug or id).
 * @param {object} params The GET parameters of the read.
 * @return {Promise<{data: object, status: number}|undefined>} The answer, or undefined when the caller must send its own GET.
 */
export function batchedAggregation(kind, register, schema, params) {
	if (!AGGREGATION_KINDS.includes(kind) || !register || !schema || !aggregationBatchServed()) {
		return Promise.resolve(undefined)
	}
	const query = aggregationQueryString(params)
	if (query === null) {
		return Promise.resolve(undefined)
	}
	const read = { kind, register, schema, query }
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
 * An aggregation read: answered by the batch when it can be, else its own
 * `axios.get(url, { params })`. Either way the caller gets an object with the
 * GET's `data`.
 *
 * @param {object} axios The @nextcloud/axios client.
 * @param {string} url The read's GET URL (from `generateUrl`).
 * @param {object} read The read.
 * @param {string} read.kind value | grouped | timeseries.
 * @param {string|number} read.register The register.
 * @param {string|number} read.schema The schema.
 * @param {object} params The GET parameters.
 * @return {Promise<{data: *}>} The answer.
 */
export async function getAggregation(axios, url, { kind, register, schema }, params) {
	const batched = await batchedAggregation(kind, register, schema, params)
	if (batched !== undefined) {
		return batched
	}
	return axios.get(prefixUrl(url), { params })
}
