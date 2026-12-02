/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Reads two components of one page ask at once go out once: the same options
 * list (two reference selects on pipelinq's Sales dashboard), and a schema a
 * list widget reads outside the store while a form widget asks the store.
 *
 * @spec openspec/changes/options-and-schema-reads-shared/specs/object-store/spec.md#requirement-the-same-options-list-asked-twice-at-once-is-read-once
 * @spec openspec/changes/options-and-schema-reads-shared/specs/object-store/spec.md#requirement-a-schema-read-outside-the-store-is-shared-with-it
 */
import { createPinia, setActivePinia } from 'pinia'
import { createObjectStore, readSchemaShared } from '../../src/store/useObjectStore.js'

const ok = (body) => ({ ok: true, status: 200, json: async () => body })
const CLIENTS = [{ id: 'c1', name: 'Gemeente A' }, { id: 'c2', name: 'Gemeente B' }]

/**
 * A store with `client` and `ticket` types registered.
 *
 * @return {object} The store.
 */
function store() {
	const s = createObjectStore('shared-reads')()
	s.registerObjectType('client', 'client', 'pipelinq')
	s.registerObjectType('ticket', 'ticket', 'pipelinq')
	return s
}

describe('useObjectStore: the same options list asked twice at once', () => {
	beforeEach(() => {
		setActivePinia(createPinia())
		global.fetch = jest.fn()
	})

	afterEach(() => {
		delete global.fetch
	})

	it('reads it once and gives each caller its own rows', async () => {
		let answer
		global.fetch.mockReturnValue(new Promise((resolve) => {
			answer = resolve
		}))
		const s = store()
		const first = s.fetchCollectionForOptions('client', { _limit: 20 })
		const second = s.fetchCollectionForOptions('client', { _limit: 20 })
		await Promise.resolve()
		answer(ok({ results: CLIENTS }))
		const [a, b] = await Promise.all([first, second])
		expect(global.fetch).toHaveBeenCalledTimes(1)
		expect(a).toEqual(CLIENTS)
		expect(b).toEqual(CLIENTS)
		expect(a).not.toBe(b)
	})

	it('reads lists with other params apart, and again once the first has settled', async () => {
		global.fetch.mockImplementation(async () => ok({ results: CLIENTS }))
		const s = store()
		await Promise.all([s.fetchCollectionForOptions('client', { _limit: 20 }), s.fetchCollectionForOptions('client', { _limit: 50 })])
		expect(global.fetch).toHaveBeenCalledTimes(2)
		await s.fetchCollectionForOptions('client', { _limit: 20 })
		expect(global.fetch).toHaveBeenCalledTimes(3)
	})
})

describe('readSchemaShared: a schema read outside the store', () => {
	beforeEach(() => {
		setActivePinia(createPinia())
		global.fetch = jest.fn()
	})

	afterEach(() => {
		delete global.fetch
	})

	it('is shared with the store\'s fetchSchema while it runs', async () => {
		let answer
		const read = jest.fn(() => new Promise((resolve) => {
			answer = resolve
		}))
		const fromList = readSchemaShared('pipelinq', 'ticket', read)
		const fromStore = store().fetchSchema('ticket')
		await Promise.resolve()
		answer({ title: 'Ticket', properties: {} })
		expect(await fromList).toEqual({ title: 'Ticket', properties: {} })
		expect(await fromStore).toEqual({ title: 'Ticket', properties: {} })
		expect(read).toHaveBeenCalledTimes(1)
		expect(global.fetch).not.toHaveBeenCalled()
	})

	it('joins the store\'s read in flight', async () => {
		global.fetch.mockResolvedValue(ok({ title: 'Ticket' }))
		const fromStore = store().fetchSchema('ticket')
		const read = jest.fn()
		const fromList = readSchemaShared('pipelinq', 'ticket', read)
		expect(await fromList).toEqual({ title: 'Ticket' })
		expect(await fromStore).toEqual({ title: 'Ticket' })
		expect(read).not.toHaveBeenCalled()
		expect(global.fetch).toHaveBeenCalledTimes(1)
	})

	it('a failed read rejects the list, answers the store null, and is not kept', async () => {
		const fromList = readSchemaShared('pipelinq', 'ticket', () => Promise.reject(new Error('500')))
		global.fetch.mockResolvedValue(ok({ title: 'Ticket' }))
		const fromStore = store().fetchSchema('ticket')
		await expect(fromList).rejects.toThrow('500')
		expect(await fromStore).toBeNull()
		expect(await readSchemaShared('pipelinq', 'ticket', async () => ({ title: 'Again' }))).toEqual({ title: 'Again' })
	})
})
