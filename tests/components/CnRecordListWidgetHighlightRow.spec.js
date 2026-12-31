/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A record-list row whose id equals a route query value is highlighted and
 * scrolled into view (nextcloud-vue#3701, the delegation notification link).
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

const ROWS = [{ uuid: 'u1', name: 'Mandate A' }, { uuid: 'u2', name: 'Mandate B' }]

function content(extra = {}) {
	return {
		endpointSource: { url: '/apps/openregister/api/delegations', responsePath: 'items' },
		rowIdField: 'uuid',
		title: '{name}',
		highlightFrom: { query: 'request' },
		...extra,
	}
}

function mountWith(query, c = content()) {
	return mount(CnRecordListWidget, {
		props: { content: c },
		global: { mocks: { $route: { query } } },
	})
}

beforeEach(() => {
	axios.get.mockReset()
	invalidateEndpointSourceCache()
	axios.get.mockResolvedValue({ data: { items: ROWS } })
	window.HTMLElement.prototype.scrollIntoView = jest.fn()
})

describe('CnRecordListWidget highlightFrom', () => {
	it('marks the row the query names and scrolls it into view', async () => {
		const w = mountWith({ request: 'u2' })
		await flush()
		const marked = w.findAll('[data-highlighted="true"]')
		expect(marked).toHaveLength(1)
		expect(marked[0].text()).toContain('Mandate B')
		expect(marked[0].attributes('aria-current')).toBe('true')
		expect(marked[0].classes()).toContain('cn-record-list__row--highlighted')
		expect(window.HTMLElement.prototype.scrollIntoView).toHaveBeenCalledTimes(1)
	})

	it('marks nothing for a value that matches no row, an empty query or no declaration', async () => {
		for (const [query, c] of [
			[{ request: 'nope' }, content()],
			[{}, content()],
			[{ request: 'u1' }, content({ highlightFrom: undefined })],
		]) {
			const w = mountWith(query, c)
			await flush()
			expect(w.findAll('[data-highlighted="true"]')).toHaveLength(0)
		}
		expect(window.HTMLElement.prototype.scrollIntoView).not.toHaveBeenCalled()
	})
})
