/**
 * An identical plain GET asked while one is in flight joins it, and each
 * caller reads its own copy of the answer.
 *
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * @spec openspec/specs/object-list-reads/spec.md#requirement-an-identical-get-in-flight-is-asked-once
 */
import { sharedGet, sharedGetKey } from '../../src/utils/batchedObjectReads.js'

const URL = '/index.php/apps/openregister/api/v1/objects/dossiq/caseType/abc'

// jsdom has no Response; a body can be read once, as in a browser.
class FakeResponse {
	constructor(body) {
		this.text = body
		this.used = false
	}

	async json() {
		if (this.used) {
			throw new TypeError('body used already')
		}
		this.used = true
		return JSON.parse(this.text)
	}

	clone() {
		if (this.used) {
			throw new TypeError('body used already')
		}
		return new FakeResponse(this.text)
	}
}

function answer(body) {
	return new FakeResponse(JSON.stringify(body))
}

describe('sharedGet', () => {
	let resolveFetch
	beforeEach(() => {
		global.Response = FakeResponse
		global.fetch = jest.fn(() => new Promise((resolve) => {
			resolveFetch = resolve
		}))
	})
	afterEach(() => {
		delete global.fetch
		delete global.Response
	})

	it('sends two identical GETs in flight once, and both read the body', async () => {
		const a = sharedGet(URL, { headers: { Accept: 'application/json' } })
		const b = sharedGet(URL, { method: 'GET', headers: { accept: 'application/json' } })
		resolveFetch(answer({ id: 'abc' }))
		const [ra, rb] = await Promise.all([a, b])
		expect(global.fetch).toHaveBeenCalledTimes(1)
		expect(await ra.json()).toEqual({ id: 'abc' })
		expect(await rb.json()).toEqual({ id: 'abc' })
	})

	it('asks again once the first GET has settled', async () => {
		const a = sharedGet(URL)
		resolveFetch(answer({ n: 1 }))
		await a
		const b = sharedGet(URL)
		resolveFetch(answer({ n: 2 }))
		expect(await (await b).json()).toEqual({ n: 2 })
		expect(global.fetch).toHaveBeenCalledTimes(2)
	})

	it('asks again after a failed GET', async () => {
		global.fetch = jest.fn().mockRejectedValueOnce(new Error('down')).mockResolvedValueOnce(answer({ ok: true }))
		await expect(sharedGet(URL)).rejects.toThrow('down')
		expect(await (await sharedGet(URL)).json()).toEqual({ ok: true })
		expect(global.fetch).toHaveBeenCalledTimes(2)
	})

	it('does not share across different headers, a signal, or a write', () => {
		expect(sharedGetKey(URL, { headers: { 'Accept-Language': 'nl' } })).not.toBe(sharedGetKey(URL, { headers: { 'Accept-Language': 'en' } }))
		expect(sharedGetKey(URL, { signal: new AbortController().signal })).toBeNull()
		expect(sharedGetKey(URL, { method: 'POST', headers: {} })).toBeNull()
		expect(sharedGetKey(URL, { method: 'DELETE' })).toBeNull()
		sharedGet(URL, { method: 'PATCH' })
		sharedGet(URL, { method: 'PATCH' })
		expect(global.fetch).toHaveBeenCalledTimes(2)
	})
})
