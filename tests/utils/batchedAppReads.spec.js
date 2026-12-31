/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * batchedAppReads: an opted-in app's API reads in one task share one batch request.
 *
 * @spec openspec/changes/app-api-reads-in-one-request/specs/app-api-reads/spec.md#requirement-an-apps-api-reads-in-one-task-go-out-as-one-request
 */

import {
	batchablePath,
	batchedAppRead,
	configureAppReadBatching,
	MAX_BATCH_READS,
	resetAppReadBatching,
} from '../../src/utils/batchedAppReads.js'

const ENDPOINT = '/apps/dossiq/api/batch-reads'

/**
 * A fake batch-read endpoint on `global.fetch`.
 *
 * @param {Function} answer Builds the response for the parsed request body.
 * @return {jest.Mock} The fetch mock.
 */
function batchServer(answer) {
	global.fetch = jest.fn(async (url, init) => answer(JSON.parse(init.body), url))
	return global.fetch
}

/**
 * A JSON response.
 *
 * @param {unknown} body The body.
 * @param {number} [status] The status.
 * @return {object} A minimal Response.
 */
function json(body, status = 200) {
	return { ok: status >= 200 && status < 300, status, json: async () => body }
}

beforeEach(() => {
	resetAppReadBatching()
})

afterEach(() => {
	delete global.fetch
})

describe('batchablePath', () => {
	it('matches only opted-in apps, with or without the index.php prefix', () => {
		configureAppReadBatching({ app: 'dossiq', endpoint: ENDPOINT })
		expect(batchablePath('/apps/dossiq/api/settings')).toEqual({ app: 'dossiq', path: '/apps/dossiq/api/settings' })
		expect(batchablePath('/nc/index.php/apps/dossiq/api/cases/1')).toEqual({ app: 'dossiq', path: '/apps/dossiq/api/cases/1' })
		expect(batchablePath('/apps/pipelinq/api/leads')).toBeNull()
		expect(batchablePath('https://evil.example/apps/dossiq/api/settings')).toBeNull()
		expect(batchablePath('//evil.example/apps/dossiq/api/settings')).toBeNull()
		expect(batchablePath(ENDPOINT)).toBeNull()
	})

	it('requires an app id and opts out on an empty endpoint', () => {
		expect(() => configureAppReadBatching({})).toThrow('app')
		configureAppReadBatching({ app: 'dossiq', endpoint: ENDPOINT })
		configureAppReadBatching({ app: 'dossiq', endpoint: null })
		expect(batchablePath('/apps/dossiq/api/settings')).toBeNull()
	})
})

describe('batchedAppRead', () => {
	it('sends the reads of one task as one POST and settles each caller', async () => {
		configureAppReadBatching({ app: 'dossiq', endpoint: ENDPOINT })
		const fetch = batchServer(({ reads }) => json({ results: reads.map((path) => ({ status: 200, body: { path } })) }))

		const [a, b, again] = await Promise.all([
			batchedAppRead('/index.php/apps/dossiq/api/cases/1/terms'),
			batchedAppRead('/apps/dossiq/api/cases/1/completeness', { full: 1 }),
			batchedAppRead('/apps/dossiq/api/cases/1/terms'),
		])

		expect(fetch).toHaveBeenCalledTimes(1)
		expect(fetch.mock.calls[0][0]).toContain(ENDPOINT)
		expect(JSON.parse(fetch.mock.calls[0][1].body).reads).toEqual([
			'/apps/dossiq/api/cases/1/terms',
			'/apps/dossiq/api/cases/1/completeness?full=1',
		])
		expect(a).toEqual({ data: { path: '/apps/dossiq/api/cases/1/terms' } })
		expect(b).toEqual({ data: { path: '/apps/dossiq/api/cases/1/completeness?full=1' } })
		expect(again).toEqual(a)
	})

	it('falls back for a non-2xx entry only', async () => {
		configureAppReadBatching({ app: 'dossiq', endpoint: ENDPOINT })
		batchServer(() => json({ results: [{ status: 200, body: { ok: true } }, { status: 403, body: { error: 'no' } }] }))

		const [allowed, refused] = await Promise.all([
			batchedAppRead('/apps/dossiq/api/a'),
			batchedAppRead('/apps/dossiq/api/b'),
		])

		expect(allowed).toEqual({ data: { ok: true } })
		expect(refused).toBeUndefined()
	})

	it('falls back for a lone read without any request', async () => {
		configureAppReadBatching({ app: 'dossiq', endpoint: ENDPOINT })
		const fetch = batchServer(() => json({ results: [] }))

		await expect(batchedAppRead('/apps/dossiq/api/a')).resolves.toBeUndefined()
		expect(fetch).not.toHaveBeenCalled()
	})

	it.each([
		['a failed request', () => Promise.reject(new Error('down'))],
		['a missing endpoint', () => json({ message: 'not found' }, 404)],
		['the wrong number of entries', () => json({ results: [{ status: 200, body: {} }] })],
	])('falls back for every read on %s', async (label, answer) => {
		configureAppReadBatching({ app: 'dossiq', endpoint: ENDPOINT })
		batchServer(answer)

		const results = await Promise.all([batchedAppRead('/apps/dossiq/api/a'), batchedAppRead('/apps/dossiq/api/b')])

		expect(results).toEqual([undefined, undefined])
	})

	it('reads as before for an app that did not opt in', async () => {
		const fetch = batchServer(() => json({ results: [] }))

		const results = await Promise.all([batchedAppRead('/apps/dossiq/api/a'), batchedAppRead('/apps/dossiq/api/b')])

		expect(results).toEqual([undefined, undefined])
		expect(fetch).not.toHaveBeenCalled()
	})

	it('splits a task with more distinct paths than one batch carries', async () => {
		configureAppReadBatching({ app: 'dossiq', endpoint: ENDPOINT })
		const fetch = batchServer(({ reads }) => json({ results: reads.map(() => ({ status: 200, body: 1 })) }))

		const reads = Array.from({ length: MAX_BATCH_READS + 2 }, (_, index) => batchedAppRead(`/apps/dossiq/api/r/${index}`))
		const results = await Promise.all(reads)

		expect(fetch).toHaveBeenCalledTimes(2)
		expect(JSON.parse(fetch.mock.calls[0][1].body).reads).toHaveLength(MAX_BATCH_READS)
		expect(results.every((result) => result && result.data === 1)).toBe(true)
	})
})
