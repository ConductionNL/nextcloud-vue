/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnStatWidget: count tiles that load together share ONE batch count request
 * instead of one aggregation request each, and fall back to their own read
 * when the batch fails.
 *
 * @spec openspec/changes/stat-tile-counts-in-one-request/specs/stat-widget/spec.md#requirement-stat-tile-counts-that-load-together-go-out-as-one-request
 */

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn() },
}))
jest.mock('@nextcloud/router', () => ({
	__esModule: true,
	generateUrl: jest.fn((p, params = {}) => `/nc${p.replace(/\{(\w+)\}/g, (m, k) => params[k])}`),
}))
jest.mock('@nextcloud/auth', () => ({
	__esModule: true,
	getCurrentUser: () => ({ uid: 'admin', displayName: 'Admin' }),
	getRequestToken: () => 'token',
}))

import axios from '@nextcloud/axios'
import { mount } from '@vue/test-utils'
import CnStatWidget from '../../src/components/CnStatWidget/CnStatWidget.vue'

const tick = () => new Promise((resolve) => setTimeout(resolve, 0))
async function flush() {
	for (let i = 0; i < 4; i++) {
		await tick()
	}
}

const stubs = {
	NcLoadingIcon: { name: 'NcLoadingIcon', template: '<span class="loading" />' },
}

/**
 * Mount one count tile.
 *
 * @param {object} filter The tile's filter.
 * @return {object} The wrapper.
 */
function tile(filter) {
	return mount(CnStatWidget, {
		propsData: { content: { source: { register: 'dossiq', schema: 'case', metric: 'count', filter } } },
		stubs,
		provide: { cnAppConfig: {}, cnWorkspaceContext: {} },
	})
}

afterEach(() => {
	delete global.fetch
})

describe('CnStatWidget: count tiles in one request', () => {
	beforeEach(() => {
		axios.get.mockReset()
	})

	it('sends the counts of tiles that mount together as one batch, @me resolved', async () => {
		global.fetch = jest.fn(async (url, init) => ({
			ok: true,
			json: async () => ({ results: JSON.parse(init.body).counts.map((c, i) => ({ count: 3 + i })) }),
		}))
		const a = tile({ assignee: '@me', isFinalStatus: false })
		const b = tile({ assignee: '@me', deadline: { gte: '2026-11-29' } })
		await flush()
		expect(global.fetch).toHaveBeenCalledTimes(1)
		expect(JSON.parse(global.fetch.mock.calls[0][1].body).counts).toEqual([
			{ register: 'dossiq', schema: 'case', filter: { assignee: 'admin', isFinalStatus: 'false' } },
			{ register: 'dossiq', schema: 'case', filter: { assignee: 'admin', deadline: { gte: '2026-11-29' } } },
		])
		expect(axios.get).not.toHaveBeenCalled()
		expect(a.vm.value).toBe(3)
		expect(b.vm.value).toBe(4)
		a.unmount()
		b.unmount()
	})

	it('reads each tile its own way when the batch fails', async () => {
		global.fetch = jest.fn(async () => ({ ok: false, status: 404, json: async () => ({}) }))
		axios.get.mockResolvedValue({ data: { value: 9 } })
		const a = tile({ isDraft: false })
		const b = tile({ isDraft: true })
		await flush()
		expect(global.fetch).toHaveBeenCalledTimes(1)
		expect(axios.get).toHaveBeenCalledTimes(2)
		expect(axios.get.mock.calls[0][0]).toContain('/aggregations/dossiq/case/value')
		expect(a.vm.value).toBe(9)
		expect(b.vm.value).toBe(9)
		a.unmount()
		b.unmount()
	})

	it('settles a tile whose count the batch withholds without asking again', async () => {
		// The source app is not installed: OpenRegister withholds both counts.
		global.fetch = jest.fn(async (url, init) => ({
			ok: true,
			json: async () => ({ results: JSON.parse(init.body).counts.map(() => ({ count: null })) }),
		}))
		const a = tile({ isDraft: false })
		const b = tile({ isDraft: true })
		await flush()
		expect(global.fetch).toHaveBeenCalledTimes(1)
		expect(axios.get).not.toHaveBeenCalled()
		expect(a.vm.value).toBeNull()
		expect(a.vm.displayError).toBe('count withheld')
		expect(a.vm.displayLoading).toBe(false)
		expect(b.vm.displayError).toBe('count withheld')
		a.unmount()
		b.unmount()
	})

	it('keeps a lone tile on its own aggregation read', async () => {
		global.fetch = jest.fn()
		axios.get.mockResolvedValue({ data: { value: 5 } })
		const a = tile({ isDraft: false })
		await flush()
		expect(global.fetch).not.toHaveBeenCalled()
		expect(axios.get).toHaveBeenCalledTimes(1)
		expect(a.vm.value).toBe(5)
		a.unmount()
	})
})
