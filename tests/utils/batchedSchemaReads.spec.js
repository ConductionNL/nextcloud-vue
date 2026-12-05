/**
 * The OpenRegister schema reads of one task go out as one batch request, and
 * every read the batch does not answer goes out as its own GET.
 *
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * @spec openspec/changes/schema-reads-in-one-request/specs/schema-reads/spec.md#requirement-schema-reads-asked-together-go-out-as-one-request
 */

jest.mock('@nextcloud/capabilities', () => ({ getCapabilities: jest.fn() }))
jest.mock('@nextcloud/router', () => ({ generateUrl: (path) => '/index.php' + path }))

import { getCapabilities } from '@nextcloud/capabilities'
import { createPinia, setActivePinia } from 'pinia'
import { createObjectStore } from '../../src/store/useObjectStore.js'
import { batchedSchemaRead, resetSchemaReadBatch, schemaFromBatchOr, schemaReadBatchServed } from '../../src/utils/batchedSchemaReads.js'

const ok = (body) => ({ ok: true, status: 200, json: async () => body })
const notFound = () => ({ ok: false, status: 404, statusText: 'Not Found', text: async () => '', json: async () => ({ error: 'Schema not found' }) })
const caseSchema = { id: 55, slug: 'case', properties: {} }
const taskSchema = { id: 61, slug: 'task', properties: {} }

/**
 * Serve the batch or not.
 *
 * @param {boolean} on Whether the capability says the batch is served.
 * @return {void}
 */
function batchServed(on) {
	getCapabilities.mockReturnValue({ openregister: { platform: { schemaReadBatch: on } } })
}

/**
 * The URLs fetch was called with.
 *
 * @return {string[]} The URLs.
 */
function urls() {
	return global.fetch.mock.calls.map(([url]) => String(url))
}

/**
 * A store with the case and task types of register dossiq.
 *
 * @return {object} The store.
 */
function store() {
	const s = createObjectStore('batch-' + Math.random())()
	s.registerObjectType('case', 'case', 'dossiq')
	s.registerObjectType('task', 'task', 'dossiq')
	return s
}

describe('batchedSchemaReads', () => {
	beforeEach(() => {
		setActivePinia(createPinia())
		resetSchemaReadBatch()
		global.fetch = jest.fn()
	})

	afterEach(() => {
		jest.restoreAllMocks()
		delete global.fetch
	})

	it('reads the capability once', () => {
		batchServed(true)
		expect(schemaReadBatchServed()).toBe(true)
		batchServed(false)
		expect(schemaReadBatchServed()).toBe(true)
	})

	it('sends the schema reads of one task as one batch, each store gets its schema', async () => {
		batchServed(true)
		global.fetch.mockResolvedValue(ok({ results: [{ status: 200, data: caseSchema }, { status: 200, data: taskSchema }] }))
		const s = store()

		const [a, b] = await Promise.all([s.fetchSchema('case'), s.fetchSchema('task')])

		expect(a).toEqual(caseSchema)
		expect(b).toEqual(taskSchema)
		expect(global.fetch).toHaveBeenCalledTimes(1)
		expect(urls()[0]).toContain('/apps/openregister/api/')
		expect(urls()[0]).toContain('/schemas/reads')
		const init = global.fetch.mock.calls[0][1]
		expect(init.method).toBe('POST')
		expect(JSON.parse(init.body)).toEqual({ reads: [{ schema: 'case', register: 'dossiq' }, { schema: 'task', register: 'dossiq' }] })
		expect(s.schemas.case).toEqual(caseSchema)
	})

	it('sends a read that is alone as its GET', async () => {
		batchServed(true)
		global.fetch.mockResolvedValue(ok(caseSchema))

		expect(await store().fetchSchema('case')).toEqual(caseSchema)
		expect(global.fetch).toHaveBeenCalledTimes(1)
		expect(urls()[0]).toContain('/schemas/case?register=dossiq')
	})

	it('sends GETs when OpenRegister does not serve the batch', async () => {
		batchServed(false)
		global.fetch.mockImplementation(async (url) => ok(String(url).includes('/case') ? caseSchema : taskSchema))
		const s = store()

		await Promise.all([s.fetchSchema('case'), s.fetchSchema('task')])

		expect(urls().some((url) => url.includes('/schemas/reads'))).toBe(false)
		expect(global.fetch).toHaveBeenCalledTimes(2)
	})

	it('takes a batched 404 as the GET answer, without sending the GET', async () => {
		batchServed(true)
		global.fetch.mockResolvedValue(ok({ results: [{ status: 200, data: caseSchema }, { status: 404, data: { error: 'Schema not found' } }] }))
		const s = store()

		const [a, b] = await Promise.all([s.fetchSchema('case'), s.fetchSchema('task')])

		expect(a).toEqual(caseSchema)
		expect(b).toBe(null)
		expect(global.fetch).toHaveBeenCalledTimes(1)
	})

	it('sends each read as its GET when the batch request fails', async () => {
		batchServed(true)
		global.fetch.mockImplementation(async (url) => {
			if (String(url).includes('/schemas/reads')) {
				return { ok: false, status: 500, statusText: 'Error', text: async () => '', json: async () => ({}) }
			}
			return String(url).includes('/case') ? ok(caseSchema) : notFound()
		})
		const s = store()

		const [a, b] = await Promise.all([s.fetchSchema('case'), s.fetchSchema('task')])

		expect(a).toEqual(caseSchema)
		expect(b).toBe(null)
		expect(urls().filter((url) => url.includes('/schemas/reads'))).toHaveLength(1)
		expect(urls().filter((url) => url.includes('?register=dossiq'))).toHaveLength(2)
	})

	it('sends a GET for a batched non-final answer, and for a malformed batch answer', async () => {
		batchServed(true)
		global.fetch.mockImplementation(async (url) => {
			if (String(url).includes('/schemas/reads')) {
				return ok({ results: [{ status: 500, data: {} }] })
			}
			return ok(String(url).includes('/case') ? caseSchema : taskSchema)
		})
		const s = store()

		const [a, b] = await Promise.all([s.fetchSchema('case'), s.fetchSchema('task')])

		expect(a).toEqual(caseSchema)
		expect(b).toEqual(taskSchema)
		expect(urls().filter((url) => url.includes('?register=dossiq'))).toHaveLength(2)
	})

	it('batches reads with different headers apart', async () => {
		batchServed(true)
		global.fetch.mockResolvedValue(ok(caseSchema))

		await Promise.all([
			batchedSchemaRead({ schema: 'case', register: 'dossiq', headers: { 'X-OpenRegister-Organisation': 'a' } }),
			batchedSchemaRead({ schema: 'task', register: 'dossiq', headers: { 'X-OpenRegister-Organisation': 'b' } }),
		])

		// Each group holds one read, so neither posts: both callers send their own GET.
		expect(global.fetch).not.toHaveBeenCalled()
	})

	it('answers undefined for a read without a schema', async () => {
		batchServed(true)
		await expect(batchedSchemaRead({ schema: '', register: 'dossiq', headers: {} })).resolves.toBeUndefined()
		expect(global.fetch).not.toHaveBeenCalled()
	})
	it('schemaFromBatchOr: two component reads share the batch, a non-2xx goes to the own read', async () => {
		batchServed(true)
		global.fetch.mockResolvedValue(ok({ results: [{ status: 200, data: caseSchema }, { status: 404, data: { error: 'Schema not found' } }] }))
		const ownRead = jest.fn(async () => {
			throw new Error('Request failed with status code 404')
		})

		const [a, b] = await Promise.allSettled([
			schemaFromBatchOr({ schema: 'case', register: 'dossiq', headers: {} }, jest.fn()),
			schemaFromBatchOr({ schema: 'ticket', register: 'pipelinq', headers: {} }, ownRead),
		])

		expect(a).toEqual({ status: 'fulfilled', value: caseSchema })
		expect(b.status).toBe('rejected')
		expect(ownRead).toHaveBeenCalledTimes(1)
		expect(global.fetch).toHaveBeenCalledTimes(1)
		expect(JSON.parse(global.fetch.mock.calls[0][1].body)).toEqual({ reads: [{ schema: 'case', register: 'dossiq' }, { schema: 'ticket', register: 'pipelinq' }] })
	})

	it('collects the reads of one frame, asked in different tasks', async () => {
		batchServed(true)
		const frames = []
		global.requestAnimationFrame = (cb) => frames.push(cb)
		global.fetch.mockResolvedValue(ok({ results: [{ status: 200, data: caseSchema }, { status: 200, data: taskSchema }] }))
		try {
			const first = batchedSchemaRead({ schema: 'case', register: 'dossiq', headers: {} })
			await new Promise((resolve) => setTimeout(resolve, 0))
			const second = batchedSchemaRead({ schema: 'task', register: 'dossiq', headers: {} })
			frames.forEach((cb) => cb())

			expect((await first).data).toEqual(caseSchema)
			expect((await second).data).toEqual(taskSchema)
			expect(global.fetch).toHaveBeenCalledTimes(1)
		} finally {
			delete global.requestAnimationFrame
		}
	})
})
