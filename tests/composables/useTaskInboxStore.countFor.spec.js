/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * The task inbox store's countFor(): batched when it can be, a one-row read when not.
 *
 * @spec openspec/changes/task-inbox-counts-in-one-request/specs/cn-tasks-entity-source/spec.md#requirement-inbox-counts-asked-together-go-out-as-one-request
 */

jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({ generateUrl: (p) => p }))

import axios from '@nextcloud/axios'
import { createPinia, setActivePinia } from 'pinia'
import { useTaskInboxStore } from '../../src/composables/useTaskInboxStore.js'

beforeEach(() => {
	setActivePinia(createPinia())
	axios.get.mockReset()
	axios.get.mockResolvedValue({ data: { results: [{ uuid: 't-1' }], total: 41 } })
})

afterEach(() => {
	delete global.fetch
})

describe('useTaskInboxStore.countFor', () => {
	it('asks the counts of one task in one POST, through the allowlist, and reads no inbox page', async () => {
		global.fetch = jest.fn(async (url, init) => ({
			ok: true,
			json: async () => ({ results: JSON.parse(init.body).counts.map((c, i) => ({ count: i + 1 })) }),
		}))
		const store = useTaskInboxStore()
		const counts = await Promise.all([
			store.countFor({ scope: 'assigned', isTerminal: false }),
			store.countFor({ scope: 'pooled', uid: 'bob', assignee: 'bob' }),
		])
		expect(counts).toEqual([1, 2])
		expect(axios.get).not.toHaveBeenCalled()
		expect(JSON.parse(global.fetch.mock.calls[0][1].body).counts).toEqual([
			{ scope: 'assigned', sort: '-dueAt', isTerminal: 'false' },
			{ scope: 'pooled', sort: '-dueAt' },
		])
		expect(store.total).toBe(0)
	})

	it('reads the total of a one-row inbox read when the count is alone or the batch fails', async () => {
		const store = useTaskInboxStore()
		expect(await store.countFor({ scope: 'pooled' })).toBe(41)
		expect(axios.get).toHaveBeenCalledWith('/apps/openregister/api/flow-tasks', { params: { scope: 'pooled', sort: '-dueAt', limit: 1 } })

		global.fetch = jest.fn(async () => ({ ok: false, status: 404, json: async () => ({}) }))
		expect(await Promise.all([store.countFor({ scope: 'all' }), store.countFor({ scope: 'pooled' })])).toEqual([41, 41])
		expect(axios.get).toHaveBeenCalledTimes(3)
	})
})
