/**
 * The store's fetch list reads (trackedFetch) share the object read batch too.
 *
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * @spec openspec/specs/object-list-reads/spec.md#requirement-the-stores-fetch-list-reads-share-the-batch-too
 */

jest.mock('@nextcloud/capabilities', () => ({ getCapabilities: jest.fn() }))
jest.mock('@nextcloud/router', () => ({ generateUrl: (path) => '/index.php' + path }))

import { getCapabilities } from '@nextcloud/capabilities'
import {
	fetchListReadOf,
	fetchOrBatch,
	onlyCarriedHeaders,
	resetObjectReadBatch,
	responseOfAnswer,
} from '../../src/utils/batchedObjectReads.js'
import { trackedFetch } from '../../src/utils/diagnostics.js'
import { buildHeaders } from '../../src/utils/headers.js'

const LIST = '/index.php/apps/openregister/api/v1/objects/dossiq/case'

// jsdom has no Response; the store runs in a browser that has one.
class FakeResponse {
	constructor(body, init = {}) {
		this.body = body
		this.status = init.status ?? 200
		this.ok = this.status >= 200 && this.status < 300
		this.headers = new Map(Object.entries(init.headers || {}))
	}

	async json() {
		return JSON.parse(this.body)
	}
}

let posts
let gets

function serve(answer = (read) => ({ status: 200, data: { results: [read.query] }, headers: { 'X-Total': '1' } })) {
	posts = []
	gets = []
	global.fetch = jest.fn(async (url, init = {}) => {
		if ((init.method || 'GET') === 'POST') {
			const reads = JSON.parse(init.body).reads
			posts.push({ url, reads })
			return { ok: true, json: async () => ({ results: reads.map(answer) }) }
		}
		gets.push(url)
		return new FakeResponse(JSON.stringify({ own: url }))
	})
}

beforeEach(() => {
	resetObjectReadBatch()
	getCapabilities.mockReturnValue({ openregister: { platform: { objectReadBatch: true } } })
	global.OC = { requestToken: 'token-1' }
	global.Response = FakeResponse
})

afterEach(() => {
	delete global.fetch
	delete global.Response
})

describe('fetchOrBatch', () => {
	it('sends the store list reads of one task as one POST, each caller getting its rows', async () => {
		serve()
		const init = { method: 'GET', headers: buildHeaders() }
		const [a, b, c] = await Promise.all([
			trackedFetch(LIST + '?_limit=3&_watching=true', init),
			trackedFetch(LIST + '?_limit=3&_recent=true', init),
			trackedFetch(LIST + '?_limit=2&isDraft=false', init),
		])
		expect(posts).toHaveLength(1)
		expect(posts[0].url).toBe('/index.php/apps/openregister/api/objects/reads')
		expect(posts[0].reads).toEqual([
			{ register: 'dossiq', schema: 'case', query: '_limit=3&_watching=true' },
			{ register: 'dossiq', schema: 'case', query: '_limit=3&_recent=true' },
			{ register: 'dossiq', schema: 'case', query: '_limit=2&isDraft=false' },
		])
		expect(gets).toEqual([])
		expect(await a.json()).toEqual({ results: ['_limit=3&_watching=true'] })
		expect(await c.json()).toEqual({ results: ['_limit=2&isDraft=false'] })
		expect(b.status).toBe(200)
		expect(b.headers.get('x-total')).toBe('1')
	})

	it('sends a lone read as its own GET', async () => {
		serve()
		const response = await fetchOrBatch(LIST + '?_limit=3', { method: 'GET', headers: buildHeaders() })
		expect(posts).toEqual([])
		expect(gets).toEqual([LIST + '?_limit=3'])
		expect(await response.json()).toEqual({ own: LIST + '?_limit=3' })
	})

	it('sends a read in an organisation as its own GET', async () => {
		serve()
		const plain = { method: 'GET', headers: buildHeaders() }
		const org = { method: 'GET', headers: buildHeaders({ organisationUuid: 'org-1' }) }
		await Promise.all([
			fetchOrBatch(LIST + '?a=1', plain),
			fetchOrBatch(LIST + '?b=1', plain),
			fetchOrBatch(LIST + '?c=1', org),
		])
		expect(posts).toHaveLength(1)
		expect(posts[0].reads.map((read) => read.query)).toEqual(['a=1', 'b=1'])
		expect(gets).toEqual([LIST + '?c=1'])
	})

	it('gives a read the batch refuses back its own GET', async () => {
		serve((read) => (read.query === 'b=1' ? { status: 422, data: { batchable: false } } : { status: 200, data: { ok: read.query } }))
		const [a, b] = await Promise.all([fetchOrBatch(LIST + '?a=1'), fetchOrBatch(LIST + '?b=1')])
		expect(await a.json()).toEqual({ ok: 'a=1' })
		expect(await b.json()).toEqual({ own: LIST + '?b=1' })
		expect(gets).toEqual([LIST + '?b=1'])
	})

	it('answers a final refusal as the GET would, without sending it', async () => {
		serve((read) => (read.query === 'b=1' ? { status: 404, data: { message: 'gone' } } : { status: 200, data: {} }))
		const [, b] = await Promise.all([fetchOrBatch(LIST + '?a=1'), fetchOrBatch(LIST + '?b=1')])
		expect(b.status).toBe(404)
		expect(b.ok).toBe(false)
		expect(gets).toEqual([])
	})

	it('sends every read as its own GET when the instance has no batch', async () => {
		getCapabilities.mockReturnValue({ openregister: { platform: {} } })
		serve()
		await Promise.all([fetchOrBatch(LIST + '?a=1'), fetchOrBatch(LIST + '?b=1')])
		expect(posts).toEqual([])
		expect(gets).toEqual([LIST + '?a=1', LIST + '?b=1'])
	})
})

describe('fetchListReadOf', () => {
	it('takes a plain list GET', () => {
		expect(fetchListReadOf(LIST + '?_limit=1', { method: 'GET', headers: buildHeaders() }))
			.toEqual({ register: 'dossiq', schema: 'case', query: '_limit=1' })
		expect(fetchListReadOf(LIST)).toEqual({ register: 'dossiq', schema: 'case', query: '' })
	})

	it('leaves every other request alone', () => {
		expect(fetchListReadOf(LIST, { method: 'POST' })).toBeNull()
		expect(fetchListReadOf(LIST, { method: 'GET', signal: {} })).toBeNull()
		expect(fetchListReadOf(LIST, { credentials: 'include' })).toBeNull()
		expect(fetchListReadOf(LIST + '/some-uuid')).toBeNull()
		expect(fetchListReadOf('/index.php/apps/openregister/api/objects/dossiq/counts')).toBeNull()
		expect(fetchListReadOf('/index.php/apps/dossiq/api/settings')).toBeNull()
		expect(fetchListReadOf(LIST, { headers: { 'X-Translation-Target-Language': 'de' } })).toBeNull()
	})
})

describe('onlyCarriedHeaders', () => {
	it('takes the headers the batch request sends itself', () => {
		expect(onlyCarriedHeaders(buildHeaders())).toBe(true)
		expect(onlyCarriedHeaders({ Accept: 'application/json', requesttoken: 'x' })).toBe(true)
		expect(onlyCarriedHeaders(undefined)).toBe(true)
	})

	it('refuses a header that can change the answer', () => {
		expect(onlyCarriedHeaders({ 'X-OpenRegister-Organisation': 'org-1' })).toBe(false)
		expect(onlyCarriedHeaders({ Authorization: 'Bearer x' })).toBe(false)
		expect(onlyCarriedHeaders({ Accept: 'text/csv' })).toBe(false)
		expect(onlyCarriedHeaders({ 'Accept-Language': 'xx-not-the-users' })).toBe(false)
	})
})

describe('responseOfAnswer', () => {
	it('builds the GET response, without a body for a bodyless status', async () => {
		const ok = responseOfAnswer({ status: 200, data: { results: [1] }, headers: { 'X-A': ['1', '2'] } })
		expect(await ok.json()).toEqual({ results: [1] })
		expect(ok.headers.get('x-a')).toBe('1, 2')
		expect(ok.headers.get('content-type')).toBe('application/json')
		expect(responseOfAnswer({ status: 204, data: null }).body).toBeNull()
	})
})

describe('a facet read', () => {
	it('goes out at once as its own GET, so the rows do not wait for it in the batch', async () => {
		serve()
		await Promise.all([
			fetchOrBatch(LIST + '?_limit=1&_facets=extend'),
			fetchOrBatch(LIST + '?_limit=20'),
			fetchOrBatch(LIST + '?_limit=1&assignee=me'),
		])
		expect(gets).toEqual([LIST + '?_limit=1&_facets=extend'])
		expect(posts).toHaveLength(1)
		expect(posts[0].reads.map((read) => read.query)).toEqual(['_limit=20', '_limit=1&assignee=me'])
		expect(fetchListReadOf(LIST + '?_facets%5Bstatus%5D=terms')).toBeNull()
	})
})

describe('a public host', () => {
	it('sends its reads as their own GETs: no session, so no batch', async () => {
		const { cnTransport, setCnTransport } = require('../../src/utils/cnTransport.js')
		const before = cnTransport()
		setCnTransport({ ...before, host: 'public' })
		try {
			serve()
			await Promise.all([fetchOrBatch(LIST + '?a=1', { method: 'GET', headers: {} }), fetchOrBatch(LIST + '?b=1', { method: 'GET', headers: {} })])
			expect(posts).toEqual([])
			expect(gets).toEqual([LIST + '?a=1', LIST + '?b=1'])
		} finally {
			setCnTransport(before)
		}
	})
})
