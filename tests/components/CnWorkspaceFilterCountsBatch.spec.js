/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A workspace filter counts its options through the shared count batch: the
 * counts of every option and of every filter on the page that load together
 * go out as ONE POST /api/objects/counts, identical counts once.
 *
 * @spec openspec/changes/archive/2026-12-05-list-counts-in-one-request/specs/index-page/spec.md#requirement-list-counts-go-out-as-one-request
 */

import { flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'
import CnWorkspaceFilterWidget from '@/components/CnWorkspaceFilterWidget/CnWorkspaceFilterWidget.vue'

jest.mock('@nextcloud/auth', () => ({ getCurrentUser: () => ({ uid: 'admin' }), getRequestToken: () => 'token-1' }))

const LENS = {
	style: 'chips',
	label: 'Show',
	writes: '@workspace.lens',
	default: 'all',
	options: [
		{ value: 'all', label: 'All', countFrom: [{ register: 'r', schema: 'ticket', filter: { status: 'open' } }, { register: 'r', schema: 'lead', filter: { status: 'open' } }] },
		{ value: 'tickets', label: 'Tickets', countFrom: { register: 'r', schema: 'ticket', filter: { status: 'open' } } },
		{ value: 'leads', label: 'Leads', countFrom: { register: 'r', schema: 'lead', filter: { status: 'open' } } },
	],
}

/**
 * @return {object} wrapper
 */
function mountChips() {
	return mount(CnWorkspaceFilterWidget, {
		props: { content: LENS },
		global: { provide: { cnWorkspaceContext: ref({}), cnTranslate: (key) => key } },
	})
}

/**
 * A fake OpenRegister: the batch count endpoint and the one-record list endpoint.
 *
 * @param {object} [opts] Options.
 * @param {boolean} [opts.batchFails] Whether the batch endpoint answers 500.
 * @return {jest.Mock} The fetch mock.
 */
function server({ batchFails = false } = {}) {
	const totals = { ticket: 7, lead: 2 }
	global.fetch = jest.fn(async (url, init) => {
		if (String(url).includes('/objects/counts')) {
			if (batchFails) {
				return { ok: false, status: 500, json: async () => ({}) }
			}
			const { counts } = JSON.parse(init.body)
			return { ok: true, json: async () => ({ results: counts.map((entry) => ({ count: totals[entry.schema] })) }) }
		}
		const schema = String(url).split('?')[0].split('/').pop()
		return { ok: true, json: async () => ({ total: totals[schema], results: [] }) }
	})
	return global.fetch
}

afterEach(() => {
	delete global.fetch
})

describe('workspace-filter counts in one request', () => {
	it('counts every option of two filters that load together with one POST, identical counts once', async () => {
		const fetch = server()
		const a = mountChips()
		const b = mountChips()
		await flushPromises()
		await new Promise((resolve) => setTimeout(resolve, 0))
		await flushPromises()

		const calls = fetch.mock.calls.map(([url]) => String(url))
		expect(calls).toHaveLength(1)
		expect(calls[0]).toContain('/apps/openregister/api/objects/counts')
		const { counts } = JSON.parse(fetch.mock.calls[0][1].body)
		expect(counts).toEqual([
			{ register: 'r', schema: 'ticket', filter: { status: 'open' } },
			{ register: 'r', schema: 'lead', filter: { status: 'open' } },
		])
		for (const wrapper of [a, b]) {
			const text = wrapper.text()
			expect(text).toContain('9')
			expect(text).toContain('7')
			expect(text).toContain('2')
		}
	})

	it('reads each count with its own list request when the batch fails', async () => {
		const fetch = server({ batchFails: true })
		const wrapper = mountChips()
		await flushPromises()
		await new Promise((resolve) => setTimeout(resolve, 0))
		await flushPromises()

		const lists = fetch.mock.calls.map(([url]) => String(url)).filter((url) => !url.includes('/objects/counts'))
		expect(lists.length).toBe(4)
		expect(lists.every((url) => url.includes('_limit=1'))).toBe(true)
		expect(wrapper.text()).toContain('9')
	})
})
