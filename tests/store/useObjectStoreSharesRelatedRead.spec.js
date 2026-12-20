/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The store's fetch-by-id and a data card's related-record read of the same
 * UUID share one request, whichever starts first.
 *
 * @spec openspec/specs/data-widget/spec.md#requirement-a-related-record-is-read-once-per-page-open
 */
import { createPinia, setActivePinia } from 'pinia'
import { createObjectStore } from '../../src/store/useObjectStore.js'
import { forgetRelatedReads, readRelatedOnce } from '../../src/utils/readRelatedOnce.js'

const UUID = '9f0c2a4e-1b2c-4d3e-8f90-0123456789ab'
const ROW = { id: UUID, '@self': { id: UUID }, title: 'Besluit' }

/**
 * A fetch answer with this JSON body.
 *
 * @param {object} body The body.
 * @return {object} The response.
 */
function ok(body) {
	return { ok: true, status: 200, json: async () => body }
}

/**
 * A store with the decision type registered.
 *
 * @return {object} The store.
 */
function store() {
	const s = createObjectStore('share-related')()
	s.registerObjectType('decision', 'dossiq', 'decision')
	return s
}

describe('useObjectStore.fetchObject shares a related read by UUID', () => {
	beforeEach(() => {
		setActivePinia(createPinia())
		global.fetch = jest.fn(async () => ok(ROW))
		forgetRelatedReads()
	})

	afterEach(() => {
		delete global.fetch
	})

	it('lets a card read join the store read in flight', async () => {
		const s = store()
		const cardGet = jest.fn(async () => ROW)
		const [fromStore, fromCard] = await Promise.all([
			s.fetchObject('decision', UUID),
			readRelatedOnce(`dossiq/44/${UUID}`, cardGet),
		])
		expect(global.fetch).toHaveBeenCalledTimes(1)
		expect(cardGet).not.toHaveBeenCalled()
		expect(fromStore).toEqual(ROW)
		expect(fromCard).toEqual(ROW)
	})

	it('joins a card read still running, and caches its answer', async () => {
		const s = store()
		let answer
		const cardGet = jest.fn(() => new Promise((resolve) => {
			answer = resolve
		}))
		const card = readRelatedOnce(`dossiq/44/${UUID}`, cardGet)
		await Promise.resolve()
		const fromStore = s.fetchObject('decision', UUID)
		answer(ROW)
		expect(await fromStore).toEqual(ROW)
		expect(await card).toEqual(ROW)
		expect(global.fetch).not.toHaveBeenCalled()
		expect(s.objects.decision[UUID]).toEqual(ROW)
	})

	it('reads itself when the joined card read fails', async () => {
		const s = store()
		readRelatedOnce(`dossiq/44/${UUID}`, async () => {
			throw new Error('503')
		}).catch(() => {})
		expect(await s.fetchObject('decision', UUID)).toEqual(ROW)
		expect(global.fetch).toHaveBeenCalledTimes(1)
	})

	it('does not reuse an answered card read: the store reads afresh', async () => {
		const s = store()
		await readRelatedOnce(`dossiq/44/${UUID}`, async () => ({ ...ROW, title: 'old' }))
		expect(await s.fetchObject('decision', UUID)).toEqual(ROW)
		expect(global.fetch).toHaveBeenCalledTimes(1)
	})

	it('does not offer a failed store read to the cards', async () => {
		const s = store()
		global.fetch = jest.fn(async () => ({ ok: false, status: 404, statusText: 'Not Found', json: async () => ({}), text: async () => '' }))
		expect(await s.fetchObject('decision', UUID)).toBeNull()
		const cardGet = jest.fn(async () => ROW)
		expect(await readRelatedOnce(`dossiq/44/${UUID}`, cardGet)).toEqual(ROW)
		expect(cardGet).toHaveBeenCalledTimes(1)
	})

	it('forgets shared reads after a write', async () => {
		const s = store()
		await s.fetchObject('decision', UUID)
		s.forgetKnownRows()
		const cardGet = jest.fn(async () => ROW)
		await readRelatedOnce(`dossiq/44/${UUID}`, cardGet)
		expect(cardGet).toHaveBeenCalledTimes(1)
	})

	it('shares nothing for a read with _extend or a non-UUID id', async () => {
		const s = store()
		await s.fetchObject('decision', UUID, { extend: ['@self.can'] })
		await s.fetchObject('decision', '42')
		const cardGet = jest.fn(async () => ROW)
		await readRelatedOnce(`dossiq/44/${UUID}`, cardGet)
		expect(cardGet).toHaveBeenCalledTimes(1)
	})
})
