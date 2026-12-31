/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A record list over an endpoint can take a typed text filter that is sent to
 * the endpoint as a query parameter (nextcloud-vue#3700, the `actingAs` filter
 * of OpenRegister's delegations screen).
 */
import axios from '@nextcloud/axios'
import { mount } from '@vue/test-utils'
import CnRecordListWidget from '../../src/components/CnRecordListWidget/CnRecordListWidget.vue'
import { invalidateEndpointSourceCache } from '../../src/composables/useEndpointSource.js'

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn() },
}))
jest.mock('@nextcloud/router', () => ({
	__esModule: true,
	generateUrl: jest.fn((p) => `/nc${p}`),
}))

async function flush() {
	for (let i = 0; i < 6; i++) {
		await new Promise((resolve) => setTimeout(resolve, 0))
	}
}

function content(extra = {}) {
	return {
		endpointSource: { url: '/apps/openregister/api/delegations', responsePath: 'items', params: { status: 'active' } },
		title: '{name}',
		textFilter: { param: 'actingAs', label: 'Show delegations over this user' },
		...extra,
	}
}

beforeEach(() => {
	axios.get.mockReset()
	invalidateEndpointSourceCache()
	axios.get.mockResolvedValue({ data: { items: [{ name: 'Mandate A' }] } })
})

describe('CnRecordListWidget textFilter', () => {
	it('reads the endpoint again with the typed value as the declared parameter', async () => {
		const w = mount(CnRecordListWidget, { props: { content: content() } })
		await flush()
		expect(axios.get).toHaveBeenCalledTimes(1)
		expect(axios.get.mock.calls[0][1].params).toEqual({ status: 'active' })

		await w.find('[data-testid="cn-record-list-text-filter-input"]').setValue('  alice ')
		// Typing alone sends nothing: the value counts once confirmed.
		await flush()
		expect(axios.get).toHaveBeenCalledTimes(1)

		await w.find('[data-testid="cn-record-list-text-filter"]').trigger('submit')
		await flush()
		expect(axios.get).toHaveBeenCalledTimes(2)
		expect(axios.get.mock.calls[1][1].params).toEqual({ status: 'active', actingAs: 'alice' })
	})

	it('drops the parameter when the box is emptied and confirmed', async () => {
		const w = mount(CnRecordListWidget, { props: { content: content() } })
		await flush()
		await w.find('[data-testid="cn-record-list-text-filter-input"]').setValue('alice')
		await w.find('[data-testid="cn-record-list-text-filter"]').trigger('submit')
		await flush()
		// The unfiltered answer is still cached; drop it so the read shows its parameters.
		invalidateEndpointSourceCache()
		await w.find('[data-testid="cn-record-list-text-filter-input"]').setValue('')
		await w.find('[data-testid="cn-record-list-text-filter"]').trigger('submit')
		await flush()
		const last = axios.get.mock.calls[axios.get.mock.calls.length - 1]
		expect(last[1].params).toEqual({ status: 'active' })
	})

	it('names the box with the label and offers it as the placeholder', async () => {
		const w = mount(CnRecordListWidget, { props: { content: content() } })
		await flush()
		expect(w.find('label').text()).toBe('Show delegations over this user')
		expect(w.find('input').attributes('placeholder')).toBe('Show delegations over this user')
	})

	it('draws no box without a param, a label, or an endpointSource', async () => {
		for (const bad of [
			content({ textFilter: { label: 'x' } }),
			content({ textFilter: { param: 'actingAs' } }),
			{ register: 'r', schema: 's', title: '{name}', textFilter: { param: 'actingAs', label: 'x' } },
		]) {
			const w = mount(CnRecordListWidget, { props: { content: bad } })
			await flush()
			expect(w.find('[data-testid="cn-record-list-text-filter"]').exists()).toBe(false)
		}
	})
})
