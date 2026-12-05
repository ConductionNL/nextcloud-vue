/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * batchedAggregation: aggregation reads asked in the same task share one batch request.
 *
 * @spec openspec/changes/aggregation-reads-in-one-request/specs/aggregation-reads/spec.md#requirement-aggregation-reads-asked-together-go-out-as-one-request
 */

import {
	aggregationBatchServed,
	aggregationQueryString,
	batchedAggregation,
	getAggregation,
	resetAggregationBatch,
} from '../../src/utils/batchedAggregation.js'

jest.mock('@nextcloud/capabilities', () => ({ getCapabilities: jest.fn() }))
const { getCapabilities } = require('@nextcloud/capabilities')

const SERVED = { openregister: { platform: { aggregationBatch: true } } }

/**
 * A fake batch endpoint on `global.fetch`.
 *
 * @param {Function} answer Builds the response for the parsed request body.
 * @return {jest.Mock} The fetch mock.
 */
function batchServer(answer) {
	global.fetch = jest.fn(async (url, init) => answer(JSON.parse(init.body), url))
	return global.fetch
}

/**
 * An answer per read: its kind and query echoed back.
 *
 * @param {object} body The batch body.
 * @return {object} The response.
 */
function echo(body) {
	return {
		ok: true,
		json: async () => ({ results: body.reads.map((r, i) => ({ status: 200, data: { value: i, kind: r.kind, query: r.query }, cache: 'miss' })) }),
	}
}

beforeEach(() => {
	resetAggregationBatch()
	getCapabilities.mockReturnValue(SERVED)
})

afterEach(() => {
	delete global.fetch
})

describe('aggregationQueryString', () => {
	it('spells the parameters as the GET would, leaving null and undefined out', () => {
		expect(aggregationQueryString({ metric: 'count', 'filter[status][ne]': 'closed', limit: 5, cumulative: true, gone: null, skip: undefined }))
			.toBe('metric=count&filter%5Bstatus%5D%5Bne%5D=closed&limit=5&cumulative=true')
		expect(aggregationQueryString({})).toBe('')
		expect(aggregationQueryString(undefined)).toBe('')
	})

	it('refuses a list or an object value', () => {
		expect(aggregationQueryString({ 'filter[status][in]': ['a', 'b'] })).toBeNull()
		expect(aggregationQueryString({ filter: { status: 'open' } })).toBeNull()
		expect(aggregationQueryString([])).toBeNull()
	})
})

describe('aggregationBatchServed', () => {
	it('reads the capability once', () => {
		expect(aggregationBatchServed()).toBe(true)
		getCapabilities.mockReturnValue({})
		expect(aggregationBatchServed()).toBe(true)
	})

	it('is false on an OpenRegister without the batch, and when capabilities cannot be read', () => {
		getCapabilities.mockReturnValue({ openregister: { platform: { apiPath: '/api/v1' } } })
		expect(aggregationBatchServed()).toBe(false)
		resetAggregationBatch()
		getCapabilities.mockImplementation(() => {
			throw new Error('no state')
		})
		expect(aggregationBatchServed()).toBe(false)
		getCapabilities.mockReset()
	})
})

describe('batchedAggregation', () => {
	it('sends reads asked together as ONE batch request, each with its own query string', async () => {
		const fetch = batchServer(echo)
		const answers = await Promise.all([
			batchedAggregation('value', 'integriq', 'call_log', { metric: 'count' }),
			batchedAggregation('timeseries', 'integriq', 'job_log', { field: '_created', interval: 'DAY', metric: 'count', from: 'a', to: 'b' }),
			batchedAggregation('grouped', 3, 12, { groupBy: 'status', metric: 'count' }),
		])
		expect(fetch).toHaveBeenCalledTimes(1)
		const [url, init] = fetch.mock.calls[0]
		expect(url).toMatch(/\/apps\/openregister\/api\/objects\/aggregations\/batch$/)
		expect(init.method).toBe('POST')
		expect(JSON.parse(init.body).reads).toEqual([
			{ kind: 'value', register: 'integriq', schema: 'call_log', query: 'metric=count' },
			{ kind: 'timeseries', register: 'integriq', schema: 'job_log', query: 'field=_created&interval=DAY&metric=count&from=a&to=b' },
			{ kind: 'grouped', register: 3, schema: 12, query: 'groupBy=status&metric=count' },
		])
		expect(answers.map((a) => a.data.kind)).toEqual(['value', 'timeseries', 'grouped'])
		expect(answers[0]).toEqual({ status: 200, data: { value: 0, kind: 'value', query: 'metric=count' } })
	})

	it('sends identical reads once and gives each caller the answer', async () => {
		const fetch = batchServer(echo)
		const answers = await Promise.all([
			batchedAggregation('value', 'r', 's', { metric: 'count' }),
			batchedAggregation('value', 'r', 's', { metric: 'count' }),
			batchedAggregation('value', 'r', 's', { metric: 'sum', field: 'n' }),
		])
		expect(JSON.parse(fetch.mock.calls[0][1].body).reads).toHaveLength(2)
		expect(answers.map((a) => a.data.value)).toEqual([0, 0, 1])
	})

	it('leaves a lone read to its own GET', async () => {
		const fetch = batchServer(echo)
		await expect(batchedAggregation('value', 'r', 's', { metric: 'count' })).resolves.toBeUndefined()
		expect(fetch).not.toHaveBeenCalled()
	})

	it('leaves every read to its own GET on an OpenRegister without the batch', async () => {
		getCapabilities.mockReturnValue({ openregister: { platform: {} } })
		const fetch = batchServer(echo)
		const answers = await Promise.all([
			batchedAggregation('value', 'r', 's', {}),
			batchedAggregation('value', 'r', 't', {}),
		])
		expect(answers).toEqual([undefined, undefined])
		expect(fetch).not.toHaveBeenCalled()
	})

	it('leaves an unknown kind, a missing reference and a list parameter to their own GET', async () => {
		await expect(batchedAggregation('report', 'r', 's', {})).resolves.toBeUndefined()
		await expect(batchedAggregation('value', '', 's', {})).resolves.toBeUndefined()
		await expect(batchedAggregation('value', 'r', 's', { 'filter[a][in]': ['x'] })).resolves.toBeUndefined()
	})

	it('leaves a read the batch did not answer with 2xx to its own GET', async () => {
		batchServer((body) => ({
			ok: true,
			json: async () => ({ results: [{ status: 403, data: { error: 'no' } }, { status: 200, data: { value: 9 } }].slice(0, body.reads.length) }),
		}))
		const answers = await Promise.all([
			batchedAggregation('value', 'r', 'secret', {}),
			batchedAggregation('value', 'r', 's', {}),
		])
		expect(answers[0]).toBeUndefined()
		expect(answers[1].data).toEqual({ value: 9 })
	})

	it('leaves every read to its own GET when the batch fails or answers the wrong shape', async () => {
		batchServer(() => ({ ok: false, json: async () => ({}) }))
		expect(await Promise.all([batchedAggregation('value', 'r', 's', {}), batchedAggregation('value', 'r', 't', {})])).toEqual([undefined, undefined])
		batchServer(() => ({ ok: true, json: async () => ({ results: [] }) }))
		expect(await Promise.all([batchedAggregation('value', 'r', 's', {}), batchedAggregation('value', 'r', 't', {})])).toEqual([undefined, undefined])
		global.fetch = jest.fn(async () => {
			throw new Error('offline')
		})
		expect(await Promise.all([batchedAggregation('value', 'r', 's', {}), batchedAggregation('value', 'r', 't', {})])).toEqual([undefined, undefined])
	})
})

describe('getAggregation', () => {
	it('answers from the batch when it can, else with the GET', async () => {
		batchServer(echo)
		const axios = { get: jest.fn(async (url, config) => ({ data: { value: 'get', url, params: config.params } })) }
		const [a, b] = await Promise.all([
			getAggregation(axios, '/u/1', { kind: 'value', register: 'r', schema: 's' }, { metric: 'count' }),
			getAggregation(axios, '/u/2', { kind: 'value', register: 'r', schema: 't' }, { metric: 'count' }),
		])
		expect(axios.get).not.toHaveBeenCalled()
		expect(a.data.kind).toBe('value')
		expect(b.data.value).toBe(1)

		const lone = await getAggregation(axios, '/u/3', { kind: 'grouped', register: 'r', schema: 's' }, { groupBy: 'x' })
		expect(axios.get).toHaveBeenCalledWith('/u/3', { params: { groupBy: 'x' } })
		expect(lone.data.value).toBe('get')
	})
})
