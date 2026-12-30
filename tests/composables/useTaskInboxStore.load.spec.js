/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * The task inbox store's load(): the newest load wins, whatever order the answers arrive in.
 *
 * @spec openspec/specs/cn-tasks-entity-source/spec.md
 */

jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({ generateUrl: (p) => p }))

import axios from '@nextcloud/axios'
import { createPinia, setActivePinia } from 'pinia'
import { useTaskInboxStore } from '../../src/composables/useTaskInboxStore.js'

/**
 * A GET whose answer the test releases by hand.
 *
 * @return {{promise: Promise<object>, resolve: Function, reject: Function}} The deferred answer.
 */
function deferred() {
	let resolve
	let reject
	const promise = new Promise((res, rej) => {
		resolve = res
		reject = rej
	})
	return { promise, resolve, reject }
}

beforeEach(() => {
	setActivePinia(createPinia())
	axios.get.mockReset()
})

describe('useTaskInboxStore.load', () => {
	it('keeps the newest filter\'s rows when the older answer arrives last', async () => {
		const older = deferred()
		const newer = deferred()
		axios.get.mockReturnValueOnce(older.promise).mockReturnValueOnce(newer.promise)
		const store = useTaskInboxStore()

		const first = store.load({ scope: 'all', objectUuid: 'case-beta' })
		const second = store.load({ scope: 'all', objectUuid: 'case-alpha' })

		newer.resolve({ data: { results: [{ uuid: 'alpha-task' }], total: 1 } })
		await second
		expect(store.tasks).toEqual([{ uuid: 'alpha-task' }])
		expect(store.loading).toBe(false)
		older.resolve({ data: { results: [{ uuid: 'beta-task' }], total: 1 } })
		await first

		expect(store.tasks).toEqual([{ uuid: 'alpha-task' }])
		expect(store.total).toBe(1)
		expect(store.loading).toBe(false)
	})

	it('does not let an older failure empty the newer rows', async () => {
		const older = deferred()
		axios.get
			.mockReturnValueOnce(older.promise)
			.mockResolvedValueOnce({ data: { results: [{ uuid: 'alpha-task' }], total: 1 } })
		const store = useTaskInboxStore()

		const first = store.load({ objectUuid: 'case-beta' })
		await store.load({ objectUuid: 'case-alpha' })
		older.reject(new Error('aborted'))
		await first

		expect(store.tasks).toEqual([{ uuid: 'alpha-task' }])
		expect(store.error).toBeNull()
	})

	it('still writes a single load\'s rows and its failure', async () => {
		axios.get.mockResolvedValueOnce({ data: { results: [{ uuid: 't-1' }], total: 7 } })
		const store = useTaskInboxStore()
		await store.load({})
		expect(store.tasks).toEqual([{ uuid: 't-1' }])
		expect(store.total).toBe(7)

		const spy = jest.spyOn(console, 'error').mockImplementation(() => {})
		axios.get.mockRejectedValueOnce(new Error('boom'))
		await store.load({})
		expect(store.tasks).toEqual([])
		expect(store.error).toBe('boom')
		spy.mockRestore()
	})
})
