/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A store page that only draws sections skips its own catalogue search.
 *
 * @spec openspec/specs/store-page/spec.md#requirement-a-store-page-draws-its-other-sources-as-sections
 */

import { flushPromises, mount } from '@vue/test-utils'
import CnStorePage from '../../src/components/CnStorePage/CnStorePage.vue'

jest.mock('@nextcloud/auth', () => ({
	getCurrentUser: jest.fn(() => ({ uid: 'admin', isAdmin: true })),
}))
jest.mock('@nextcloud/dialogs', () => ({
	showError: jest.fn(),
	showSuccess: jest.fn(),
}))
jest.mock('@nextcloud/router', () => ({
	generateUrl: (p) => p,
}))

const github = { id: 'github', title: 'Apps on GitHub', url: '/apps/buildiq/api/shop/github/search', itemsPath: 'results' }

/**
 * Answer every read with one section item.
 *
 * @return {void}
 */
function stubFetch() {
	global.fetch = jest.fn(() => Promise.resolve({
		ok: true,
		json: () => Promise.resolve({ outcome: 'ok', cards: [], results: [{ id: 'gh1', title: 'Timesheets' }] }),
	}))
}

/**
 * The URLs the page asked for.
 *
 * @return {string[]} The fetched URLs.
 */
function fetched() {
	return global.fetch.mock.calls.map(([url]) => url)
}

describe('CnStorePage without its own catalogue search', () => {
	beforeEach(stubFetch)

	it('makes no request to the store items route and draws no kind chips or empty state', async () => {
		const wrapper = mount(CnStorePage, { props: { app: 'buildiq', mainSearch: false, sections: [github] } })
		await flushPromises()
		await flushPromises()
		expect(fetched().some((url) => url.includes('/api/store/items'))).toBe(false)
		expect(fetched().some((url) => url.includes('/shop/github/search'))).toBe(true)
		expect(wrapper.find('[data-testid="store-kind-all"]').exists()).toBe(false)
		expect(wrapper.find('[data-testid="store-unreachable"]').exists()).toBe(false)
		expect(wrapper.text()).not.toContain('Nothing matches that search')
		expect(wrapper.find('[data-testid="store-section-github"]').text()).toContain('Timesheets')
	})

	it('reads the switch from page.config.mainSearch', async () => {
		mount(CnStorePage, { props: { app: 'buildiq', page: { config: { mainSearch: false, sections: [github] } } } })
		await flushPromises()
		expect(fetched().some((url) => url.includes('/api/store/items'))).toBe(false)
	})

	it('still searches the catalogue when nothing turns it off', async () => {
		const wrapper = mount(CnStorePage, { props: { app: 'buildiq', sections: [github] } })
		await flushPromises()
		expect(fetched().some((url) => url.includes('/api/store/items'))).toBe(true)
		expect(wrapper.find('[data-testid="store-kind-all"]').exists()).toBe(true)
	})
})
