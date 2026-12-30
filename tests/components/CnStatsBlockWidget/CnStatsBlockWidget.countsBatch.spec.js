/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Count entries of a stats block that mount together go out as ONE
 * `POST /api/objects/counts` (the shared count batch) instead of one
 * aggregation GET each; a failed batch and a non-count metric still read the
 * aggregation endpoint.
 *
 * @spec openspec/changes/archive/2026-12-05-list-counts-in-one-request/specs/index-page/spec.md#requirement-list-counts-go-out-as-one-request
 */

import { mount } from '@vue/test-utils'

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn(), post: jest.fn() },
}))

const axios = require('@nextcloud/axios').default
const CnStatsBlockWidget = require('../../../src/components/CnStatsBlockWidget/CnStatsBlockWidget.vue').default

const StatsBlockStub = {
	name: 'CnStatsBlock',
	props: ['title', 'count', 'countLabel', 'loading', 'variant', 'clickable', 'route', 'showZeroCount', 'horizontal'],
	template: '<div class="stats-stub" :data-title="title" :data-count="count" />',
}

async function flush() {
	for (let i = 0; i < 8; i++) {
		await new Promise((resolve) => setTimeout(resolve))
	}
}

function mountWidget(entries) {
	return mount(CnStatsBlockWidget, { propsData: { entries }, stubs: { CnStatsBlock: StatsBlockStub } })
}

const counts = (wrapper) => wrapper.findAll('.stats-stub').map((b) => [b.attributes('data-title'), b.attributes('data-count')])

const ENTRIES = [
	{ title: 'Active accounts', register: 'portaliq', schema: 'portalAccount', filter: { status: 'active' } },
	{ title: 'Active sessions', register: 'portaliq', schema: 'portalSession', filter: { revoked: false } },
	{ title: 'Unread messages', register: 'portaliq', schema: 'portalMessage', filter: { read: false } },
]

let originalFetch

beforeEach(() => {
	axios.get.mockReset()
	axios.get.mockResolvedValue({ data: { value: 99 } })
	originalFetch = global.fetch
})

afterEach(() => {
	global.fetch = originalFetch
})

describe('CnStatsBlockWidget: count entries in one batch', () => {
	it('sends the counts as one POST objects/counts and shows each figure', async () => {
		global.fetch = jest.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve({ results: [{ count: 4 }, { count: 7 }, { count: 2 }] }) }))
		const wrapper = mountWidget(ENTRIES)
		await flush()
		expect(global.fetch).toHaveBeenCalledTimes(1)
		const [url, init] = global.fetch.mock.calls[0]
		expect(url).toContain('/apps/openregister/api/objects/counts')
		expect(init.method).toBe('POST')
		expect(JSON.parse(init.body).counts).toEqual([
			{ register: 'portaliq', schema: 'portalAccount', filter: { status: 'active' } },
			{ register: 'portaliq', schema: 'portalSession', filter: { revoked: 'false' } },
			{ register: 'portaliq', schema: 'portalMessage', filter: { read: 'false' } },
		])
		expect(axios.get).not.toHaveBeenCalled()
		expect(counts(wrapper)).toEqual([['Active accounts', '4'], ['Active sessions', '7'], ['Unread messages', '2']])
	})

	it('reads each count from the aggregation endpoint when the batch fails', async () => {
		global.fetch = jest.fn(() => Promise.resolve({ ok: false, status: 500, json: () => Promise.resolve({}) }))
		const wrapper = mountWidget(ENTRIES)
		await flush()
		expect(axios.get).toHaveBeenCalledTimes(3)
		expect(axios.get.mock.calls[0][0]).toContain('/aggregations/portaliq/portalAccount/value')
		expect(counts(wrapper).map(([, count]) => count)).toEqual(['99', '99', '99'])
	})

	it('keeps a non-count metric on the aggregation endpoint', async () => {
		global.fetch = jest.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve({ results: [] }) }))
		mountWidget([
			{ title: 'Total', register: 'r', schema: 's', metric: 'sum', field: 'amount' },
			{ title: 'Average', register: 'r', schema: 's', metric: 'avg', field: 'amount' },
		])
		await flush()
		expect(global.fetch).not.toHaveBeenCalled()
		expect(axios.get).toHaveBeenCalledTimes(2)
		expect(axios.get.mock.calls[0][1].params).toMatchObject({ metric: 'sum', field: 'amount' })
	})
})
