/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A menu entry whose `count` is `{ register, schema, filter }` gets the
 * total of that filtered list, with the filter's tokens resolved, written
 * under the entry's id so the index page's whole-schema total is untouched.
 * The badges asked together share one `POST objects/counts`; a lone badge,
 * or one the batch cannot answer, reads through axios with `_limit: 1`.
 *
 * @spec openspec/specs/zuiddrecht-pixel-gaps/spec.md#requirement-a-menu-entry-counts-a-filtered-list
 */
import { mount } from '@vue/test-utils'

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { post: jest.fn().mockRejectedValue(new Error('no batch route')), get: jest.fn() },
}))
jest.mock('@nextcloud/auth', () => ({ getCurrentUser: jest.fn(() => ({ uid: 'pieter', displayName: 'Pieter' })) }))

const axios = require('@nextcloud/axios').default
const CnAppRoot = require('../../src/components/CnAppRoot/CnAppRoot.vue').default
const { countAnswers, countKey, trackCounts } = require('../../src/utils/countsInFlight.js')
const { dispatchObjectsChanged } = require('../../src/utils/objectSignals.js')

function tick() {
	return new Promise((resolve) => setTimeout(resolve))
}

// A badge waits a task, joins the counts batch (a task), then reads alone.
async function flush() {
	for (let i = 0; i < 4; i++) {
		await tick()
	}
}

function mountRoot(menu) {
	return mount(CnAppRoot, {
		propsData: {
			manifest: {
				version: '1.0.0',
				menu,
				pages: [{ id: 'Cases', route: '/cases', type: 'index', title: 'Cases', config: { register: 'dossiq', schema: 'case' } }],
			},
			appId: 'dossiq',
			requiresApps: [],
		},
		mocks: { $route: { name: 'Cases' } },
		stubs: { 'router-view': true, NcAppSettingsDialog: true, NcAppSettingsSection: true },
	})
}

describe('CnAppRoot — filtered menu-entry counts', () => {
	beforeEach(() => {
		axios.get.mockReset()
	})

	it('provides an empty cnMenuItemCounts and fetches nothing for integer and auto counts', async () => {
		const wrapper = mountRoot([{ id: 'all', label: 'All', route: 'Cases', count: 'auto' }, { id: 'n', label: 'N', route: 'Cases', count: 3 }])
		await flush()
		expect(wrapper.vm.$options.provide.call(wrapper.vm).cnMenuItemCounts).toEqual({})
		expect(axios.get.mock.calls.filter(([url]) => String(url).includes('/api/objects/'))).toHaveLength(0)
	})

	it('fetches each object count with the resolved filter and writes the total under the entry id', async () => {
		axios.get.mockImplementation(async (url, { params }) => ({ data: { total: params.assignee === 'pieter' ? 6 : 3, results: [] } }))
		const wrapper = mountRoot([
			{ id: 'mine', label: 'My work', route: 'Cases', count: { register: 'dossiq', schema: 'case', filter: { assignee: '@me' } } },
			{
				id: 'group',
				label: 'Group',
				children: [{ id: 'queue', label: 'Queue', route: 'Cases', count: { register: 'dossiq', schema: 'case', filter: { assignee: 'none' } } }],
			},
		])
		await flush()
		await flush()
		const calls = axios.get.mock.calls.filter(([url]) => String(url).includes('/api/objects/'))
		expect(calls).toHaveLength(2)
		expect(calls[0][0]).toContain('/apps/openregister/api/objects/dossiq/case')
		expect(calls[0][1]).toEqual({ params: { _limit: 1, assignee: 'pieter' } })
		expect(wrapper.vm.cnMenuItemCounts).toEqual({ mine: 6, queue: 3 })
		expect(wrapper.vm.cnMenuCounts).toEqual({})
	})

	it('reads the counts of a changed list again, and only those', async () => {
		// Rehearsal R3: the Team queue badge kept 2 after a claim until reload.
		let queued = 2
		axios.get.mockImplementation(async (url) => ({ data: { total: String(url).includes('/dossiq/case') ? queued : 9, results: [] } }))
		const wrapper = mountRoot([
			{ id: 'queue', label: 'Queue', route: 'Cases', count: { register: 'dossiq', schema: 'case', filter: { assignee: 'IS NULL' } } },
			{ id: 'tasks', label: 'Tasks', route: 'Cases', count: { register: 'dossiq', schema: 'task' } },
		])
		await flush()
		expect(wrapper.vm.cnMenuItemCounts).toEqual({ queue: 2, tasks: 9 })
		axios.get.mockClear()

		queued = 1
		dispatchObjectsChanged({ register: 'dossiq', schema: 'case', id: 'case-1' })
		await flush()

		const calls = axios.get.mock.calls.filter(([url]) => String(url).includes('/api/objects/'))
		expect(calls).toHaveLength(1)
		expect(calls[0][0]).toContain('/dossiq/case')
		expect(wrapper.vm.cnMenuItemCounts).toEqual({ queue: 1, tasks: 9 })
	})

	it('stops listening once unmounted', async () => {
		axios.get.mockResolvedValue({ data: { total: 2, results: [] } })
		const wrapper = mountRoot([{ id: 'queue', label: 'Queue', route: 'Cases', count: { register: 'dossiq', schema: 'case' } }])
		await flush()
		wrapper.destroy ? wrapper.destroy() : wrapper.unmount()
		axios.get.mockClear()

		dispatchObjectsChanged({ register: 'dossiq', schema: 'case' })
		await flush()

		expect(axios.get).not.toHaveBeenCalled()
	})

	it('leaves the badge unrendered when the request fails', async () => {
		axios.get.mockRejectedValue(new Error('500'))
		const wrapper = mountRoot([{ id: 'mine', label: 'My work', route: 'Cases', count: { register: 'dossiq', schema: 'case' } }])
		await flush()
		expect(wrapper.vm.cnMenuItemCounts).toEqual({})
	})

	it('takes the answer of a counts batch already out for the same list and filter, without a request', async () => {
		// dossiq Cases: the Queue badge counted what the index page's tabs had out in their batch.
		const wrapper = mountRoot([{ id: 'queue', label: 'Queue', route: 'Cases', count: { register: 'dossiq', schema: 'case', filter: { isDraft: false, assignee: 'IS NULL' } } }])
		// The page's batch goes out in the same turn, after the badge started (both woke on one team read).
		const { answers, settle } = countAnswers()
		trackCounts([countKey('dossiq', 'case', { assignee: 'IS NULL', isDraft: 'false' })], answers)
		await flush()
		settle([5])
		await flush()
		expect(axios.get.mock.calls.filter(([url]) => String(url).includes('/api/objects/'))).toHaveLength(0)
		expect(wrapper.vm.cnMenuItemCounts).toEqual({ queue: 5 })
	})

	it('sends the badges asked together as one counts batch, without a list read each', async () => {
		// pipelinq: the Mine and Unassigned ticket badges were two GET ?_limit=1 in every page's boot burst.
		const fetchMock = jest.fn(async (url, init) => ({
			ok: true,
			json: async () => ({ results: JSON.parse(init.body).counts.map(({ filter }) => ({ count: filter.assignee === 'pieter' ? 4 : 7 })) }),
		}))
		const saved = global.fetch
		global.fetch = fetchMock
		try {
			const wrapper = mountRoot([
				{ id: 'mine', label: 'Mine', route: 'Cases', count: { register: 'dossiq', schema: 'case', filter: { assignee: '@me', status: { notIn: ['resolved'] } } } },
				{ id: 'open', label: 'Unassigned', route: 'Cases', count: { register: 'dossiq', schema: 'case', filter: { assignee: 'IS NULL' } } },
			])
			await flush()
			expect(fetchMock).toHaveBeenCalledTimes(1)
			expect(fetchMock.mock.calls[0][0]).toContain('/apps/openregister/api/objects/counts')
			expect(JSON.parse(fetchMock.mock.calls[0][1].body).counts).toHaveLength(2)
			expect(axios.get.mock.calls.filter(([url]) => String(url).includes('/api/objects/'))).toHaveLength(0)
			expect(wrapper.vm.cnMenuItemCounts).toEqual({ mine: 4, open: 7 })
		} finally {
			global.fetch = saved
		}
	})
})
