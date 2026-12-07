/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The journey run store: the one place a journey's answers are written.
 * Components never call the run API; they call this.
 *
 * It speaks OpenRegister's journey-run API as served
 * (`/apps/openregister/api/journeys/{journeyId}/runs`, change
 * or-form-and-journey-registry): `POST answer` commits a step's writes, all
 * or none; `POST save` keeps a part-way run as the draft of the journey's
 * first destination (an anonymous run gets a resume token once); `GET resume`
 * reads a saved run back. There is no separate submit: a step's writes are
 * committed when that step is answered.
 *
 * @spec openspec/changes/journey-runtime/tasks.md#task-3
 * @spec openspec/changes/journey-run-store-openregister-api/tasks.md#task-1
 */

import { reactive } from 'vue'
import { cnFetchJson } from '../utils/cnFetch.js'

/** The header an anonymous run presents its resume token in. */
export const JOURNEY_RUN_TOKEN_HEADER = 'X-Journey-Run-Token'

/**
 * The answerable steps of a journey in order: top-level steps and the steps of a section.
 *
 * @param {object|null} journey The journey.
 * @return {object[]} The leaves.
 */
function leavesOf(journey) {
	const leaves = []
	for (const step of (journey && Array.isArray(journey.steps)) ? journey.steps : []) {
		if (step && Array.isArray(step.steps) && step.steps.length > 0) {
			leaves.push(...step.steps.filter((s) => s && typeof s === 'object'))
		} else if (step && typeof step === 'object') {
			leaves.push(step)
		}
	}
	return leaves
}

/**
 * The field names a step asks for: its form fields and its declared `fields`.
 *
 * @param {object} step The step.
 * @return {string[]} The names.
 */
function fieldNamesOf(step) {
	const declared = [
		...((step.form && Array.isArray(step.form.fields)) ? step.form.fields : []),
		...(Array.isArray(step.fields) ? step.fields : []),
	]
	const names = []
	for (const field of declared) {
		const name = typeof field === 'string' ? field : (field && (field.key || field.field || field.name))
		if (typeof name === 'string' && name !== '' && !names.includes(name)) {
			names.push(name)
		}
	}
	return names
}

/**
 * Create a run store bound to OpenRegister's journey-run API.
 *
 * The run is created on the first saved step, so looking at a journey writes
 * nothing. A step that declares `writes[]` is answered (its writes commit,
 * all or none); before the first commit, any other step is saved as the
 * run's draft, so closing a dialog or leaving the page loses nothing:
 * `resume(runId)` restores the reached step and answers in any host. A
 * `payment` step's outcome is the provider's to keep and is not sent.
 *
 * @param {object} [options] Options.
 * @param {string} [options.endpoint] Run API base of this journey, default
 * `/apps/openregister/api/journeys/{journeyId}/runs`.
 * @param {string} [options.journeyId] The journey the run belongs to.
 * @param {object} [options.journey] The journey itself: which steps write and
 * which fields each asks for. Without it every step is answered.
 * @param {string} [options.token] An anonymous run's resume token.
 * @param {object|(() => object)} [options.headers] Headers every run request
 * carries, or a function answering them at each request: a host whose
 * filers are not Nextcloud users (a portal resident) sends its own session
 * credential to its own run endpoint this way. Read per request, so a
 * rotated credential is picked up; the store's own headers win over these.
 * `state.written` holds the objects the run's steps committed, by write name
 * (`{ as: { as, id, register?, schema?, reference? } }`), read from the API's
 * answers; a `payment` step raises its fee on one of them.
 *
 * @return {object} `{ state, resume, save, submit, report }`.
 */
export function createJourneyRunStore(options = {}) {
	const journeyId = options.journeyId || (options.journey && options.journey.id) || null
	const base = (options.endpoint || `/apps/openregister/api/journeys/${encodeURIComponent(journeyId || '')}/runs`).replace(/\/$/, '')
	const journey = options.journey || null
	const leaves = leavesOf(journey)
	const state = reactive({
		runId: null,
		journeyId,
		answers: {},
		position: null,
		written: {},
		token: options.token || null,
		status: 'idle',
		failures: [],
		saving: false,
		error: null,
	})

	/**
	 * The headers of one run request: the host's (`options.headers`), then the
	 * store's own, then the run's resume token when it has one.
	 *
	 * @param {object} own The request's own headers.
	 * @return {object} The headers.
	 *
	 * @spec openspec/changes/archive/2026-12-07-journey-run-store-host-headers/tasks.md#task-1
	 */
	const requestHeaders = (own) => {
		let host = typeof options.headers === 'function' ? options.headers() : options.headers
		if (!host || typeof host !== 'object' || Array.isArray(host)) {
			host = {}
		}
		return { ...host, ...own, ...(state.token ? { [JOURNEY_RUN_TOKEN_HEADER]: state.token } : {}) }
	}

	const leaf = (stepId) => leaves.find((s) => s.id === stepId) || null
	const isPayment = (stepId) => {
		const step = leaf(stepId)
		return !!step && step.type === 'payment'
	}
	const writes = (stepId) => {
		if (journey === null) {
			return true
		}
		const step = leaf(stepId)
		return !!step && Array.isArray(step.writes) && step.writes.length > 0
	}
	const journeyWrites = () => journey === null || leaves.some((s) => Array.isArray(s.writes) && s.writes.length > 0)

	/**
	 * The answers in scope at a step, keyed by field name: those of the steps up
	 * to and including it, never a later step's (the API refuses those) and
	 * never a payment outcome.
	 *
	 * @param {string} stepId The step.
	 * @return {object} The flat answers.
	 */
	const scoped = (stepId) => {
		if (leaves.length === 0) {
			return Object.assign({}, ...Object.values(state.answers).filter((a) => a && typeof a === 'object'))
		}
		const at = leaves.findIndex((s) => s.id === stepId)
		const upTo = at === -1 ? leaves : leaves.slice(0, at + 1)
		return Object.assign({}, ...upTo.filter((s) => s.type !== 'payment' && state.answers[s.id]).map((s) => state.answers[s.id]))
	}

	const send = (body) => ({
		headers: requestHeaders({ 'Content-Type': 'application/json' }),
		body: JSON.stringify(body),
	})

	/**
	 * Keep the objects a step committed, by write name: `committed.objects`
	 * (a step with `writes[]`), `objects`, or a `written` map. These are what
	 * a `payment` step raises its fee on.
	 *
	 * @param {object} answer The API answer.
	 * @return {void}
	 *
	 * @spec openspec/changes/journey-payment-step/tasks.md#task-3
	 */
	const keepWritten = (answer) => {
		if (!answer || typeof answer !== 'object') {
			return
		}
		const next = { ...state.written }
		if (answer.written && typeof answer.written === 'object' && !Array.isArray(answer.written)) {
			Object.assign(next, answer.written)
		}
		const objects = answer.committed && Array.isArray(answer.committed.objects)
			? answer.committed.objects
			: (Array.isArray(answer.objects) ? answer.objects : [])
		for (const entry of objects) {
			if (entry && typeof entry.as === 'string' && entry.as !== '' && entry.id) {
				next[entry.as] = { ...entry }
			}
		}
		state.written = next
	}

	/**
	 * Answer a step: the API checks the answers' scope and commits the step's writes.
	 *
	 * @param {string} stepId The step.
	 * @return {Promise<object>} The API's answer.
	 */
	const answerStep = async (stepId) => {
		const body = { step: stepId, answers: scoped(stepId) }
		if (state.runId !== null && Object.keys(state.written).length === 0) {
			// The saved draft is left by this step's write.
			body._draft = state.runId
		}
		const answer = await cnFetchJson(`${base}/answer`, { method: 'POST', ...send(body) })
		keepWritten(answer)
		return answer
	}

	/**
	 * Split a saved run's flat answers back over the steps that ask for them.
	 *
	 * @param {object} flat The answers by field name.
	 * @param {string} reached The step the run reached.
	 * @return {object} The answers by step id.
	 */
	const byStep = (flat, reached) => {
		if (leaves.length === 0) {
			return Object.keys(flat).length > 0 ? { [reached]: { ...flat } } : {}
		}
		const out = {}
		for (const step of leaves) {
			const own = {}
			for (const name of fieldNamesOf(step)) {
				if (Object.hasOwn(flat, name)) {
					own[name] = flat[name]
				}
			}
			if (Object.keys(own).length > 0) {
				out[step.id] = own
			}
		}
		return out
	}

	return {
		state,

		/**
		 * Load a saved run: its answers and the step it reached. Skips the
		 * request when this store already holds that run, and when there is
		 * neither a run id nor a resume token to ask with.
		 *
		 * @param {string} runId The run (its draft's id) to resume.
		 * @return {Promise<void>}
		 */
		async resume(runId) {
			if ((!runId && !state.token) || (runId && state.runId === runId)) {
				return
			}
			state.status = 'loading'
			try {
				const run = await cnFetchJson(`${base}/resume`, {
					...(runId ? { query: { run: runId } } : {}),
					headers: requestHeaders({}),
				})
				state.runId = run.run || run.id || runId || null
				state.journeyId = run.journey || state.journeyId
				state.position = run.step || null
				const flat = run.answers && typeof run.answers === 'object' && !Array.isArray(run.answers) ? run.answers : {}
				state.answers = byStep(flat, state.position)
				state.written = {}
				keepWritten(run)
				state.status = 'active'
			} catch (error) {
				state.status = 'error'
				state.error = error
				throw error
			}
		},

		/**
		 * Record a completed step's answers and where the filer goes next.
		 *
		 * @param {string} stepId The step that completed.
		 * @param {object} stepAnswers Its answers.
		 * @param {string|null} position The step to resume at.
		 * @return {Promise<void>}
		 */
		async save(stepId, stepAnswers, position) {
			state.answers = { ...state.answers, [stepId]: stepAnswers }
			state.position = position
			state.error = null
			if (isPayment(stepId)) {
				// The provider keeps the payment's outcome; the run has no field for it.
				state.status = 'active'
				return
			}
			state.saving = true
			try {
				if (writes(stepId)) {
					await answerStep(stepId)
				} else if (journeyWrites() && Object.keys(state.written).length === 0) {
					const draft = await cnFetchJson(`${base}/save`, { method: 'POST', ...send({ step: stepId, answers: scoped(stepId), ...(state.runId ? { _draft: state.runId } : {}) }) })
					state.runId = (draft && draft.id) || state.runId
					if (draft && typeof draft.token === 'string' && draft.token !== '') {
						state.token = draft.token
					}
				}
				state.status = 'active'
			} catch (error) {
				state.error = error
				throw error
			} finally {
				state.saving = false
			}
		},

		/**
		 * Submit the run: answer the step it stands at, which commits that
		 * step's writes. Earlier steps' writes were committed when answered.
		 *
		 * @return {Promise<object>} The API's answer, or what the run wrote.
		 */
		async submit() {
			if (Object.keys(state.answers).length === 0) {
				throw new Error('The journey has no saved answers to submit.')
			}
			state.saving = true
			try {
				const at = state.position
				const result = at && writes(at)
					? await answerStep(at)
					: { journey: state.journeyId, step: at, next: null, committed: null, written: { ...state.written } }
				state.status = 'submitted'
				return result
			} catch (error) {
				state.error = error
				throw error
			} finally {
				state.saving = false
			}
		},

		/**
		 * Record that a branch rule could not be evaluated (the default step was
		 * used). Kept on the store: the run API has no route for it.
		 *
		 * @param {Error} error Why the rule failed.
		 * @param {object} condition The rule's condition.
		 * @return {Promise<void>}
		 */
		async report(error, condition) {
			const failure = { message: error && error.message ? error.message : String(error), condition }
			state.failures = [...state.failures, failure]
		},
	}
}
