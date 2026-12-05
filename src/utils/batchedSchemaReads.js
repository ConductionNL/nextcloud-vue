/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * batchedSchemaReads: the OpenRegister schema reads a page asks together share ONE request.
 *
 * The object store reads a type's schema before it reads the type's objects
 * (`GET /api/schemas/{schema}?register={register}`), so a board with several
 * list widgets asks one schema per widget in the same task, each its own
 * request paying Nextcloud's bootstrap in the same php-fpm pool (~45-55 ms of
 * server CPU each on the reference stack; three in one batch cost ~68 ms
 * together instead of ~150). When two or more are asked in the same task and
 * the instance's OpenRegister advertises the batch
 * (`openregister.platform.schemaReadBatch`), they go out as ONE
 * `POST /api/schemas/reads`; OpenRegister answers each read through the code
 * its GET reaches, for the same caller, with the same status and body.
 *
 * A read that is alone, every read of a batch whose request fails or answers
 * malformed, and every read on an OpenRegister without the batch resolve
 * `undefined`: the caller sends its own GET, exactly as before.
 *
 * @module utils/batchedSchemaReads
 * @spec openspec/changes/schema-reads-in-one-request/specs/schema-reads/spec.md#requirement-schema-reads-asked-together-go-out-as-one-request
 */

import { getCapabilities } from '@nextcloud/capabilities'
import { trackedFetch } from './diagnostics.js'
import { prefixUrl } from './headers.js'

/**
 * The longest a read waits for the frame its batch leaves in.
 *
 * @type {number}
 */
export const FRAME_WAIT_CAP_MS = 32

let pending = null
let served

/**
 * Whether the instance's OpenRegister serves the schema read batch. Read once
 * per page; a page without capabilities is asked again on the next call.
 *
 * @return {boolean} True when the batch may be posted.
 */
export function schemaReadBatchServed() {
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
	served = capabilities.openregister?.platform?.schemaReadBatch === true
	return served
}

/**
 * Forget what was read from the capabilities and drop a collecting batch. For tests.
 *
 * @return {void}
 */
export function resetSchemaReadBatch() {
	served = undefined
	pending = null
}

/**
 * The headers a read's group is keyed on: every header but the request token.
 *
 * @param {object} headers The read's headers.
 * @return {string} The group key.
 */
function groupKeyOf(headers) {
	const kept = Object.entries(headers || {})
		.filter(([name]) => name.toLowerCase() !== 'requesttoken')
		.sort(([a], [b]) => (a < b ? -1 : 1))
	return JSON.stringify(kept)
}

/**
 * Send one group of reads: alone, each resolves undefined; else one batch request.
 *
 * @param {Array<{read: object, resolve: function((object|undefined)): void}>} group The reads of one group.
 * @return {Promise<void>}
 */
async function flushGroup(group) {
	if (group.length < 2) {
		group.forEach(({ resolve }) => resolve(undefined))
		return
	}
	const reads = group.map(({ read }) => (read.register ? { schema: read.schema, register: read.register } : { schema: read.schema }))
	let answers = null
	try {
		const response = await trackedFetch(prefixUrl('/apps/openregister/api/schemas/reads'), {
			method: 'POST',
			headers: { ...group[0].read.headers, 'Content-Type': 'application/json' },
			body: JSON.stringify({ reads }),
		})
		if (response && response.ok) {
			const data = await response.json()
			if (data && Array.isArray(data.results) && data.results.length === reads.length) {
				answers = data.results
			}
		}
	} catch {
		answers = null
	}
	group.forEach(({ resolve }, index) => {
		const answer = answers === null ? undefined : answers[index]
		resolve(answer && typeof answer.status === 'number' ? answer : undefined)
	})
}

/**
 * Send the reads collected in one task, one batch per group of equal headers.
 *
 * @param {Array<{read: object, resolve: function((object|undefined)): void}>} batch The collected reads.
 * @return {void}
 */
function flush(batch) {
	const groups = new Map()
	for (const entry of batch) {
		const key = groupKeyOf(entry.read.headers)
		if (!groups.has(key)) {
			groups.set(key, [])
		}
		groups.get(key).push(entry)
	}
	for (const group of groups.values()) {
		flushGroup(group)
	}
}

/**
 * Run the flush once the reads of this frame are in.
 *
 * Widgets ask their schemas when their own earlier reads answer, and two
 * answers that arrive together are still two tasks, so a same-task window
 * catches one read each. The collection waits for the next animation frame
 * (the reads would wait for the render anyway), and for a task when the page
 * draws no frames (hidden, or no `requestAnimationFrame`); a timer bounds the
 * wait when frames are throttled.
 *
 * @param {function(): void} run The flush.
 * @return {void}
 */
function scheduleFlush(run) {
	let ran = false
	const once = () => {
		if (!ran) {
			ran = true
			run()
		}
	}
	const drawsFrames = typeof requestAnimationFrame === 'function'
		&& !(typeof document !== 'undefined' && document.visibilityState === 'hidden')
	if (!drawsFrames) {
		setTimeout(once, 0)
		return
	}
	requestAnimationFrame(once)
	setTimeout(once, FRAME_WAIT_CAP_MS)
}

/**
 * Ask one schema read, sharing one request with the other schema reads asked in the same task.
 *
 * @param {{schema: string, register: (string|null), headers: object}} read The schema (id or slug), the register it is scoped to, and the headers its GET would send.
 * @return {Promise<{status: number, data: (object|null)}|undefined>} The read's answer, or undefined when the caller must send its own GET.
 */
export function batchedSchemaRead(read) {
	if (!read || read.schema === undefined || read.schema === null || read.schema === '' || !schemaReadBatchServed()) {
		return Promise.resolve(undefined)
	}
	return new Promise((resolve) => {
		if (pending === null) {
			pending = []
			scheduleFlush(() => {
				const batch = pending
				pending = null
				flush(batch)
			})
		}
		pending.push({ read: { schema: String(read.schema), register: read.register ? String(read.register) : null, headers: read.headers || {} }, resolve })
	})
}

/**
 * A schema from the batch when the batch answers it with a 2xx, else from the caller's own read.
 *
 * For a component that reads a schema with its own GET (CnObjectListWidget):
 * every answer but a 2xx goes to that GET, so its errors stay the GET's errors.
 *
 * @param {{schema: string, register: (string|null), headers: object}} read The read, as for {@link batchedSchemaRead}.
 * @param {function(): Promise<object|null>} ownRead The caller's own GET.
 * @return {Promise<object|null>} The schema.
 */
export function schemaFromBatchOr(read, ownRead) {
	// Without the batch the own read leaves at once, as before (no extra tick).
	if (!schemaReadBatchServed()) {
		return ownRead()
	}
	return batchedSchemaRead(read).then((batched) => {
		if (batched && batched.status >= 200 && batched.status < 300 && batched.data && typeof batched.data === 'object') {
			return batched.data
		}
		return ownRead()
	})
}
