/**
 * The OpenRegister object list reads of one task go out as one batch request,
 * and every read the batch does not answer goes out as its own GET.
 *
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * @spec openspec/specs/object-list-reads/spec.md#requirement-object-list-reads-asked-together-go-out-as-one-request
 */

jest.mock('@nextcloud/capabilities', () => ({ getCapabilities: jest.fn() }))
jest.mock('@nextcloud/router', () => ({ generateUrl: (path) => '/index.php' + path }))

import { getCapabilities } from '@nextcloud/capabilities'
import axiosLib from 'axios'
import {
	applyOpenRegisterReadBatching,
	carriedQueryOf,
	listReadOf,
	objectReadBatchServed,
	onlyCarriedHeaders,
	resetObjectReadBatch,
} from '../../src/utils/batchedObjectReads.js'
import { buildHeaders } from '../../src/utils/headers.js'
import { resetOpenRegisterVersionedPrefix } from '../../src/utils/openRegisterApiPath.js'

const LIST = '/index.php/apps/openregister/api/v1/objects/dossiq/case'

function client() {
	const own = []
	const instance = axiosLib.create({
		adapter: async (config) => {
			own.push(instance.getUri(config))
			return { data: { own: true, url: instance.getUri(config) }, status: 200, statusText: 'OK', headers: {}, config, request: {} }
		},
	})
	applyOpenRegisterReadBatching(instance)
	return { instance, own }
}

function answerWith(results, ok = true) {
	global.fetch = jest.fn(async (url, init) => ({
		ok,
		json: async () => ({ results: typeof results === 'function' ? results(JSON.parse(init.body).reads) : results }),
	}))
}

beforeEach(() => {
	resetObjectReadBatch()
	resetOpenRegisterVersionedPrefix()
	getCapabilities.mockReturnValue({ openregister: { platform: { objectReadBatch: true, apiPath: '/api/v1' } } })
	global.OC = { requestToken: 'token-1' }
})

afterEach(() => {
	delete global.fetch
})

describe('batchedObjectReads', () => {
	it('sends the list reads of one task as one POST, each with the query string its GET would send', async () => {
		const { instance, own } = client()
		answerWith((reads) => reads.map((read) => ({ status: 200, data: { results: [read.query] }, headers: { 'X-OR-Cache': 'miss' } })))

		const [a, b] = await Promise.all([
			instance.get(LIST, { params: { _limit: 3, _watching: true } }),
			instance.get(LIST, { params: { _limit: 2, '_order[deadline]': 'asc', _extend: ['caseType'] } }),
		])

		expect(global.fetch).toHaveBeenCalledTimes(1)
		const [url, init] = global.fetch.mock.calls[0]
		expect(url).toBe('/index.php/apps/openregister/api/v1/objects/reads')
		expect(init.method).toBe('POST')
		expect(init.headers.requesttoken).toBe('token-1')
		const reads = JSON.parse(init.body).reads
		expect(reads.map((read) => [read.register, read.schema])).toEqual([['dossiq', 'case'], ['dossiq', 'case']])
		expect(new URLSearchParams(reads[0].query).get('_watching')).toBe('true')
		expect(new URLSearchParams(reads[1].query).getAll('_extend[]')).toEqual(['caseType'])
		expect(new URLSearchParams(reads[1].query).get('_order[deadline]')).toBe('asc')
		expect(a.data).toEqual({ results: [reads[0].query] })
		expect(b.status).toBe(200)
		expect(b.headers['x-or-cache']).toBe('miss')
		expect(own).toEqual([])
	})

	it('batches reads carrying the user-language Accept-Language default that registerTranslations sets on the client', async () => {
		const { instance, own } = client()
		const language = buildHeaders()['Accept-Language']
		expect(language).toBeTruthy()
		instance.defaults.headers.common['Accept-Language'] = language
		answerWith((reads) => reads.map((read) => ({ status: 200, data: { results: [read.query] } })))

		await Promise.all([
			instance.get(LIST, { params: { _limit: 3 } }),
			instance.get(LIST, { params: { _limit: 2 } }),
			instance.get(LIST, { params: { _limit: 1 }, headers: { 'Accept-Language': 'xx' } }),
		])

		expect(global.fetch).toHaveBeenCalledTimes(1)
		expect(JSON.parse(global.fetch.mock.calls[0][1].body).reads.map((read) => read.query)).toEqual(['_limit=3', '_limit=2'])
		// Another language than the batch request's: its own GET.
		expect(own).toEqual([LIST + '?_limit=1'])
	})

	it('groups reads by the parameters OpenRegister reads below the action, each group one POST carrying them', async () => {
		const { instance, own } = client()
		answerWith((reads) => reads.map((read) => ({ status: 200, data: { results: [read.query] } })))

		const answers = await Promise.all([
			instance.get(LIST, { params: { _limit: 3, _lang: 'nl' } }),
			instance.get(LIST, { params: { _limit: 2, _lang: 'nl' } }),
			instance.get(LIST, { params: { _limit: 4, _lang: 'en' } }),
			instance.get(LIST, { params: { _limit: 5 } }),
			instance.get(LIST, { params: { _limit: 6 } }),
		])

		expect(global.fetch).toHaveBeenCalledTimes(2)
		const urls = global.fetch.mock.calls.map(([url]) => url).sort()
		expect(urls).toEqual([
			'/index.php/apps/openregister/api/v1/objects/reads',
			'/index.php/apps/openregister/api/v1/objects/reads?_lang=nl',
		])
		const nl = global.fetch.mock.calls.find(([url]) => url.endsWith('?_lang=nl'))
		expect(JSON.parse(nl[1].body).reads.map((read) => new URLSearchParams(read.query).get('_limit'))).toEqual(['3', '2'])
		// The only `_lang=en` read is alone in its group: its own GET.
		expect(own).toHaveLength(1)
		expect(own[0]).toContain('_lang=en')
		expect(answers[2].data.own).toBe(true)
		expect(answers[0].data.own).toBeUndefined()
	})

	it('carries the request-read parameters of a query, and refuses a doubled or bracketed one', () => {
		expect(carriedQueryOf('_limit=3&_lang=nl&_extend[]=caseType')).toBe('_lang=nl')
		expect(carriedQueryOf('_limit=3')).toBe('')
		expect(carriedQueryOf('')).toBe('')
		expect(carriedQueryOf('_lang=nl&_purpose=audit')).toBe('_lang=nl&_purpose=audit')
		expect(carriedQueryOf('_lang=nl&_lang=en')).toBe('!')
		expect(carriedQueryOf('_lang[]=nl')).toBe('!')
	})

	it('sends reads that cannot carry their parameters as their own GETs', async () => {
		const { instance, own } = client()
		answerWith([])

		await Promise.all([
			instance.get(LIST + '?_lang=nl&_lang=en'),
			instance.get(LIST + '?_lang=nl&_lang=en&_limit=2'),
		])

		expect(global.fetch).not.toHaveBeenCalled()
		expect(own).toHaveLength(2)
	})

	it('asks identical reads once', async () => {
		const { instance } = client()
		answerWith((reads) => reads.map(() => ({ status: 200, data: { results: [] } })))

		await Promise.all([instance.get(LIST, { params: { _limit: 1 } }), instance.get(LIST, { params: { _limit: 1 } }), instance.get(LIST, { params: { _limit: 2 } })])

		expect(JSON.parse(global.fetch.mock.calls[0][1].body).reads).toHaveLength(2)
	})

	it('sends a read that is alone as its own GET', async () => {
		const { instance, own } = client()
		answerWith([])

		const response = await instance.get(LIST, { params: { _limit: 1 } })

		expect(global.fetch).not.toHaveBeenCalled()
		expect(response.data.own).toBe(true)
		expect(own).toHaveLength(1)
	})

	it('sends every read as its own GET when OpenRegister does not serve the batch', async () => {
		getCapabilities.mockReturnValue({ openregister: { platform: { apiPath: '/api/v1' } } })
		const { instance, own } = client()
		answerWith([])

		await Promise.all([instance.get(LIST, { params: { _limit: 1 } }), instance.get(LIST, { params: { _limit: 2 } })])

		expect(global.fetch).not.toHaveBeenCalled()
		expect(own).toHaveLength(2)
	})

	it('sends a read the batch answers with a status its GET could answer differently as its own GET', async () => {
		const { instance, own } = client()
		answerWith([
			{ status: 422, data: { batchable: false }, headers: {} },
			{ status: 200, data: { results: ['ok'] }, headers: {} },
			{ status: 500, data: { title: 'Server error' }, headers: {} },
			{ status: 401, data: { title: 'Unauthorized' }, headers: {} },
			{ status: 404, data: { batchable: false }, headers: {} },
		])

		const [a, b, c, d, e] = await Promise.all([
			instance.get(LIST, { params: { _limit: 1, id: 'x' } }),
			instance.get(LIST, { params: { _limit: 2 } }),
			instance.get(LIST, { params: { _limit: 3 } }),
			instance.get(LIST, { params: { _limit: 4 } }),
			instance.get(LIST, { params: { _limit: 5 } }),
		])

		expect(a.data.own).toBe(true)
		expect(b.data).toEqual({ results: ['ok'] })
		expect(c.data.own).toBe(true)
		expect(d.data.own).toBe(true)
		expect(e.data.own).toBe(true)
		expect(own).toHaveLength(4)
	})

	it('answers a read the batch refuses for good with the GET\'s error, without sending the GET', async () => {
		// @spec openspec/specs/object-list-reads/spec.md#requirement-a-read-the-batch-refuses-for-good-is-not-sent-again
		const { instance, own } = client()
		const notFound = { type: 'about:blank', title: 'Not Found', status: 404, detail: "Register not found: 'decidiq'" }
		answerWith([
			{ status: 200, data: { results: ['ok'] }, headers: {} },
			{ status: 404, data: notFound, headers: { 'API-Version': '1' } },
			{ status: 403, data: { title: 'Forbidden' }, headers: {} },
		])

		const [ok, missing, forbidden] = await Promise.allSettled([
			instance.get(LIST, { params: { _limit: 2 } }),
			instance.get('/index.php/apps/openregister/api/v1/objects/decidiq/decision', { params: { _limit: 4 } }),
			instance.get(LIST, { params: { _limit: 1, owner: 'x' } }),
		])

		expect(ok.value.data).toEqual({ results: ['ok'] })
		expect(missing.status).toBe('rejected')
		expect(axiosLib.isAxiosError(missing.reason)).toBe(true)
		expect(missing.reason.message).toBe('Request failed with status code 404')
		expect(missing.reason.code).toBe('ERR_BAD_REQUEST')
		expect(missing.reason.response.status).toBe(404)
		expect(missing.reason.response.data).toEqual(notFound)
		expect(missing.reason.response.headers['api-version']).toBe('1')
		expect(forbidden.reason.response.status).toBe(403)
		expect(own).toHaveLength(0)
	})

	it('hands a refusal to a caller whose validateStatus accepts it as a response', async () => {
		// @spec openspec/specs/object-list-reads/spec.md#requirement-a-read-the-batch-refuses-for-good-is-not-sent-again
		const { instance, own } = client()
		answerWith([
			{ status: 404, data: { title: 'Not Found' }, headers: {} },
			{ status: 200, data: { results: [] }, headers: {} },
		])

		const [missing] = await Promise.all([
			instance.get(LIST, { params: { _limit: 1 }, validateStatus: () => true }),
			instance.get(LIST, { params: { _limit: 2 } }),
		])

		expect(missing.status).toBe(404)
		expect(missing.data).toEqual({ title: 'Not Found' })
		expect(own).toHaveLength(0)
	})

	it('sends every read as its own GET when the batch request fails', async () => {
		const { instance, own } = client()
		answerWith([], false)

		await Promise.all([instance.get(LIST, { params: { _limit: 1 } }), instance.get(LIST, { params: { _limit: 2 } })])

		expect(own).toHaveLength(2)
	})

	it('leaves reads with a header of their own, writes and non-list paths alone', async () => {
		const { instance, own } = client()
		answerWith((reads) => reads.map(() => ({ status: 200, data: {} })))

		await Promise.all([
			instance.get(LIST, { params: { _limit: 1 }, headers: { 'X-Portal-Subject': 'p1' } }),
			instance.get(LIST + '/0b1c2d3e', { params: {} }),
			instance.get('/index.php/apps/openregister/api/v1/objects/aggregations/dossiq/case/value'),
			instance.post(LIST, { title: 'x' }),
			instance.get('/index.php/apps/dossiq/api/settings'),
		])

		expect(global.fetch).not.toHaveBeenCalled()
		expect(own).toHaveLength(5)
	})

	it('leaves a read with an abort signal alone', async () => {
		const { instance, own } = client()
		answerWith((reads) => reads.map(() => ({ status: 200, data: {} })))

		await Promise.all([
			instance.get(LIST, { params: { _limit: 1 }, signal: new AbortController().signal }),
			instance.get(LIST, { params: { _limit: 2 }, signal: new AbortController().signal }),
		])

		expect(global.fetch).not.toHaveBeenCalled()
		expect(own).toHaveLength(2)
	})
})

describe('listReadOf', () => {
	const uri = (config) => axiosLib.getUri(config)

	it('reads register, schema and query of versioned and unversioned list paths', () => {
		expect(listReadOf({ url: LIST, params: { _limit: 1 } }, uri)).toEqual({ register: 'dossiq', schema: 'case', query: '_limit=1' })
		expect(listReadOf({ url: '/index.php/apps/openregister/api/objects/a%20b/c?x=1' }, uri)).toEqual({ register: 'a b', schema: 'c', query: 'x=1' })
	})

	it('is null for an action path, a single object or another method', () => {
		expect(listReadOf({ url: '/index.php/apps/openregister/api/v1/objects/dossiq/reads' }, uri)).toBeNull()
		expect(listReadOf({ url: LIST + '/id-1' }, uri)).toBeNull()
		expect(listReadOf({ url: LIST, method: 'delete' }, uri)).toBeNull()
		// OpenRegister's other two-segment GETs are not list reads.
		expect(listReadOf({ url: '/index.php/apps/openregister/api/objects/0b6c6a4e-uuid/available-actions' }, uri)).toBeNull()
		expect(listReadOf({ url: '/apps/openregister/api/objects/0b6c6a4e-uuid/available-actions' }, uri)).toBeNull()
		expect(listReadOf({ url: '/index.php/apps/openregister/api/objects/vectorize/stats' }, uri)).toBeNull()
		expect(listReadOf({ url: LIST, responseType: 'blob' }, uri)).toBeNull()
	})
})

describe('onlyCarriedHeaders', () => {
	it('accepts the headers the batch request carries, refuses others', () => {
		expect(onlyCarriedHeaders({ Accept: 'application/json, text/plain, */*', requesttoken: 't', 'X-Requested-With': 'XMLHttpRequest' })).toBe(true)
		expect(onlyCarriedHeaders(new axiosLib.AxiosHeaders({ Accept: 'application/json' }))).toBe(true)
		expect(onlyCarriedHeaders({ Accept: 'application/ld+json' })).toBe(true)
		expect(onlyCarriedHeaders({ Accept: 'text/csv' })).toBe(false)
		expect(onlyCarriedHeaders({ 'If-None-Match': '"e1"' })).toBe(false)
		expect(onlyCarriedHeaders({ 'Accept-Language': 'de' })).toBe(false)
	})
})

describe('applyOpenRegisterReadBatching', () => {
	it('is idempotent and needs a client with interceptors', () => {
		const instance = axiosLib.create()
		const use = jest.spyOn(instance.interceptors.request, 'use')
		expect(applyOpenRegisterReadBatching(instance)).toBe(true)
		expect(applyOpenRegisterReadBatching(instance)).toBe(true)
		expect(use).toHaveBeenCalledTimes(1)
		expect(applyOpenRegisterReadBatching({})).toBe(false)
	})

	it('reads the capability once per page', () => {
		getCapabilities.mockClear()
		objectReadBatchServed()
		objectReadBatchServed()
		expect(getCapabilities).toHaveBeenCalledTimes(1)
	})
})
