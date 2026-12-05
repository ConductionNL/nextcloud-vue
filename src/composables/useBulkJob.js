/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * useBulkJob: the library side of OpenRegister's bulk action job.
 *
 * A bulk act on a selection is one job on the server, never a loop of saves in
 * the browser. The job is created as a preview (it writes nothing and says
 * per row what would happen), and only a separate commit writes. The contract,
 * which OpenRegister owns:
 *
 *  - `GET  /apps/openregister/api/bulk-actions` answers
 *    `{ results: [{ id, label, description, requiresJustification, guards, reversible, reversalWindow }], ceiling, undoCeiling }`.
 *  - `POST /apps/openregister/api/bulk-jobs` with
 *    `{ action, parameters, selection: {ids:[…]} | {query:{…}}, register, schema, justification? }`
 *    answers 201 with the previewed job, or 422 `{ error, reason, details }`
 *    when the ceiling or a guard refuses it, or 400 `{ error }`.
 *  - `GET  /bulk-jobs/{id}`, `POST /bulk-jobs/{id}/commit`, `POST /bulk-jobs/{id}/cancel`,
 *    `GET  /bulk-jobs/{id}/members?outcome=&limit=&offset=` follow the job.
 *
 * The job envelope carries `state` (previewed, running, paused, cancelling,
 * cancelled, completed, failed), `total`, `processed` and
 * `counts: { applied, skipped, refused, failed }`.
 *
 * @module composables/useBulkJob
 */

import * as axiosModule from '@nextcloud/axios'
import { generateUrl } from '@nextcloud/router'

const axios = axiosModule.default || axiosModule

/**
 * OpenRegister's built-in bulk actions this library offers on the selection strip.
 *
 * @type {{setField: string, transition: string}}
 */
export const BULK_ACTION_IDS = Object.freeze({
	setField: 'openregister:set-properties',
	transition: 'openregister:transition',
})

/** The states in which a job still has work ahead of it. */
const ACTIVE_STATES = ['running', 'cancelling']

/** The paging keys a list request carries and a query selection must not. */
const PAGING_KEYS = ['_limit', '_page', '_offset', 'limit', 'page', 'offset']

let catalogue = null

/**
 * Forget the cached action catalogue (tests, or after an app was enabled).
 *
 * @return {void}
 */
export function resetBulkActionCache() {
	catalogue = null
}

/**
 * A job creation OpenRegister refused (ceiling or guard), with its sentence.
 */
export class BulkJobRefusal extends Error {

	/**
	 * @param {string} message The server's sentence.
	 * @param {string|null} reason The refusal key, e.g. `ceiling`.
	 * @param {object} details The refusal's details, e.g. `{ ceiling, count }`.
	 */
	constructor(message, reason = null, details = {}) {
		super(message)
		this.name = 'BulkJobRefusal'
		this.reason = reason
		this.details = details || {}
	}

}

/**
 * The bulk job endpoint for a path under `/api`.
 *
 * @param {string} path The path after `/apps/openregister/api`.
 * @param {object} [params] Url parameters.
 * @return {string} The url.
 */
function apiUrl(path, params) {
	return generateUrl(`/apps/openregister/api${path}`, params)
}

/**
 * The list request turned into a query selection: the page's filters, search
 * and sort, without paging, so the job selects what the user saw counted.
 *
 * @param {object|null|undefined} listQuery The list request's parameters.
 * @return {object} The query.
 */
export function querySelectionOf(listQuery) {
	const query = {}
	for (const [key, value] of Object.entries(listQuery || {})) {
		if (!PAGING_KEYS.includes(key) && value !== undefined) {
			query[key] = value
		}
	}
	return query
}

/**
 * Turn an axios error into the sentence to show, keeping a refusal typed.
 *
 * @param {Error} e The error.
 * @return {Error} A BulkJobRefusal for a 422, otherwise an Error with the server's sentence.
 */
function toJobError(e) {
	const data = e && e.response && e.response.data
	if (e && e.response && e.response.status === 422 && data) {
		return new BulkJobRefusal(data.error || e.message, data.reason || null, data.details || {})
	}
	const message = (data && (data.error || data.message)) || (e && e.message) || 'The bulk job failed'
	const error = new Error(message)
	error.status = e && e.response ? e.response.status : null
	return error
}

/**
 * Wait for a number of milliseconds.
 *
 * @param {number} ms Milliseconds.
 * @return {Promise<void>}
 */
function wait(ms) {
	return new Promise((resolve) => setTimeout(resolve, ms))
}

/**
 * Follow one OpenRegister bulk job from preview to outcome.
 *
 * ```js
 * const job = useBulkJob()
 * const ids = await job.actionIds()            // Set of what this instance can run
 * const preview = await job.preview({ action: BULK_ACTION_IDS.setField,
 *     parameters: { properties: { theme: 'wonen' } },
 *     selection: { ids: ['…'] }, register: 3, schema: 12 })
 * const rows = await job.members({ outcome: 'skipped' })
 * await job.commit()
 * const done = await job.poll({ onProgress: (envelope) => … })
 * ```
 *
 * @return {object} The job's operations and its last envelope (`job.current()`).
 */
export function useBulkJob() {
	let current = null

	/**
	 * The actions this instance can run, read once per session.
	 *
	 * @return {Promise<{results: Array<object>, ceiling: number|null, undoCeiling: number|null}>} The catalogue.
	 */
	async function actions() {
		if (!catalogue) {
			catalogue = axios.get(apiUrl('/bulk-actions'))
				.then((res) => {
					const data = (res && res.data) || {}
					return {
						results: Array.isArray(data.results) ? data.results : [],
						ceiling: typeof data.ceiling === 'number' ? data.ceiling : null,
						undoCeiling: typeof data.undoCeiling === 'number' ? data.undoCeiling : null,
					}
				})
				.catch(() => {
					// No OpenRegister, or one without bulk jobs: nothing is offered.
					// Not cached, so a later page may ask again.
					catalogue = null
					return { results: [], ceiling: null, undoCeiling: null }
				})
		}
		return catalogue
	}

	/**
	 * The ids of the actions this instance can run.
	 *
	 * @return {Promise<Set<string>>} The ids.
	 */
	async function actionIds() {
		const { results } = await actions()
		return new Set(results.map((entry) => entry && entry.id).filter(Boolean))
	}

	/**
	 * Create the job as a preview. Writes nothing.
	 *
	 * @param {object} request The job.
	 * @param {string} request.action The action id.
	 * @param {object} request.parameters The action's parameters.
	 * @param {{ids: Array<string>}|{query: object}} request.selection The selection.
	 * @param {number|string} request.register The register id.
	 * @param {number|string} request.schema The schema id.
	 * @param {string} [request.justification] The reason, when the action asks for one.
	 * @return {Promise<object>} The previewed job.
	 * @throws {BulkJobRefusal} When the ceiling or a guard refuses the selection.
	 */
	async function preview({ action, parameters = {}, selection, register, schema, justification }) {
		const body = { action, parameters, selection, register, schema }
		if (justification) {
			body.justification = justification
		}
		try {
			const res = await axios.post(apiUrl('/bulk-jobs'), body)
			current = res.data
			return current
		} catch (e) {
			throw toJobError(e)
		}
	}

	/**
	 * The job id, refusing when there is no previewed job.
	 *
	 * @param {string} verb What the caller wanted to do, for the message.
	 * @return {number} The id.
	 */
	function requireJob(verb) {
		if (!current || current.id === undefined || current.id === null) {
			throw new Error(`Preview the bulk job before you ${verb} it.`)
		}
		return current.id
	}

	/**
	 * Commit the previewed job: from here on it writes.
	 *
	 * @param {string} [justification] The reason, when the action asks for one.
	 * @return {Promise<object>} The running job.
	 */
	async function commit(justification) {
		const id = requireJob('commit')
		if (current.state !== 'previewed') {
			throw new Error('Only a previewed bulk job can be committed.')
		}
		try {
			const res = await axios.post(apiUrl(`/bulk-jobs/${id}/commit`), justification ? { justification } : {})
			current = res.data
			return current
		} catch (e) {
			throw toJobError(e)
		}
	}

	/**
	 * Cancel the job (a preview is dropped, a running job stops after its current row).
	 *
	 * @return {Promise<object>} The job.
	 */
	async function cancel() {
		const id = requireJob('cancel')
		try {
			const res = await axios.post(apiUrl(`/bulk-jobs/${id}/cancel`), {})
			current = res.data
			return current
		} catch (e) {
			throw toJobError(e)
		}
	}

	/**
	 * Read the job again.
	 *
	 * @return {Promise<object>} The job.
	 */
	async function refresh() {
		const id = requireJob('read')
		try {
			const res = await axios.get(apiUrl(`/bulk-jobs/${id}`))
			current = res.data
			return current
		} catch (e) {
			throw toJobError(e)
		}
	}

	/**
	 * Read the job until it stops running.
	 *
	 * @param {object} [options] Options.
	 * @param {number} [options.intervalMs] Milliseconds between reads.
	 * @param {number} [options.maxPolls] Reads before giving up and returning the last envelope.
	 * @param {Function} [options.onProgress] Called with each envelope.
	 * @return {Promise<object>} The last envelope.
	 */
	async function poll({ intervalMs = 1000, maxPolls = 600, onProgress } = {}) {
		let envelope = current
		for (let i = 0; i < maxPolls && envelope && ACTIVE_STATES.includes(envelope.state); i++) {
			await wait(intervalMs)
			envelope = await refresh()
			if (typeof onProgress === 'function') {
				onProgress(envelope)
			}
		}
		return envelope
	}

	/**
	 * The job's rows with their outcome and reason.
	 *
	 * @param {object} [filter] Filter.
	 * @param {string} [filter.outcome] `applied`, `skipped`, `refused` or `failed`.
	 * @param {number} [filter.limit] Page size.
	 * @param {number} [filter.offset] Offset.
	 * @return {Promise<{results: Array<object>, total: number}>} The rows.
	 */
	async function members({ outcome, limit = 100, offset = 0 } = {}) {
		const id = requireJob('read the rows of')
		const params = { limit, offset }
		if (outcome) {
			params.outcome = outcome
		}
		try {
			const res = await axios.get(apiUrl(`/bulk-jobs/${id}/members`), { params })
			const data = res.data || {}
			return { results: Array.isArray(data.results) ? data.results : [], total: data.total || 0 }
		} catch (e) {
			throw toJobError(e)
		}
	}

	return {
		actions,
		actionIds,
		preview,
		commit,
		cancel,
		refresh,
		poll,
		members,
		current: () => current,
		reset: () => { current = null },
	}
}
