/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnLinkCardsPage sections that read their cards from an app endpoint
 * (`cardsFrom.url`), say so when they have none (`emptyText`), and a page
 * notice filled from a query parameter.
 */
var mockGet = jest.fn()

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: (...args) => mockGet(...args) },
}))

jest.mock('@nextcloud/router', () => ({
	__esModule: true,
	generateUrl: (url) => `/index.php${url}`,
}))

jest.mock('@nextcloud/capabilities', () => ({
	getCapabilities: jest.fn(() => ({})),
}))

import { mount } from '@vue/test-utils'
import CnLinkCardsPage from '../../src/components/CnLinkCardsPage/CnLinkCardsPage.vue'

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

/**
 * @param {object} props The page props.
 * @param {object} query The route query.
 * @return {object} The mounted page.
 */
function mountPage(props, query = {}) {
	const $router = {
		resolve: jest.fn((to) => ({ href: `/index.php/apps/x/${to.name || to.path}${to.params ? '/' + Object.values(to.params).join('/') : ''}` })),
		push: jest.fn(() => Promise.resolve()),
	}
	return mount(CnLinkCardsPage, {
		propsData: { title: 'Records', ...props },
		global: { provide: { cnTranslate: (key) => key, cnManifest: { runtime: {} }, cnPermissions: [] }, mocks: { $router, $route: { query, params: {} } } },
	})
}

const cardIds = (wrapper) => wrapper.findAll('[data-testid="cn-link-card"]').map((card) => card.attributes('data-card-id'))
const from = { url: '/apps/shillinq/api/custom-record-types', route: 'RecordTypeIndex', param: 'type', idField: 'slug', labelField: 'name', descriptionField: 'summary' }

describe('CnLinkCardsPage endpoint source', () => {
	beforeEach(() => {
		mockGet.mockReset()
	})

	it('shows one card per item an endpoint answers, linked to the route', async () => {
		mockGet.mockResolvedValue({ data: [{ slug: 'a', name: 'Alpha', summary: 'First' }, { slug: 'b', name: 'Beta' }, { slug: 'c', name: 'Gamma' }] })
		const wrapper = mountPage({ sections: [{ id: 'types', title: 'Types', cardsFrom: from }] })
		await flush()
		await flush()
		expect(mockGet).toHaveBeenCalledWith('/index.php/apps/shillinq/api/custom-record-types', { params: {} })
		expect(cardIds(wrapper)).toEqual(['types-a', 'types-b', 'types-c'])
	})

	it('reads the list at responsePath and sends params', async () => {
		mockGet.mockResolvedValue({ data: { data: { items: [{ slug: 'a', name: 'Alpha' }] } } })
		const wrapper = mountPage({ sections: [{ id: 'types', title: 'Types', cardsFrom: { ...from, params: { active: 1 }, responsePath: 'data.items' } }] })
		await flush()
		await flush()
		expect(mockGet).toHaveBeenCalledWith('/index.php/apps/shillinq/api/custom-record-types', { params: { active: 1 } })
		expect(cardIds(wrapper)).toEqual(['types-a'])
	})

	it('shows the section emptyText and the page empty state when the endpoint answers no items', async () => {
		mockGet.mockResolvedValue({ data: [] })
		const wrapper = mountPage({ emptyLabel: 'No types yet', sections: [{ id: 'types', title: 'Types', emptyText: 'Nothing configured', cardsFrom: from }] })
		await flush()
		await flush()
		expect(wrapper.find('[data-testid="cn-link-cards-section-empty"]').text()).toBe('Nothing configured')
		expect(wrapper.find('[data-testid="cn-link-cards-empty"]').text()).toBe('No types yet')
		expect(cardIds(wrapper)).toEqual([])
	})

	it('hides emptyText and the page empty state while the section has cards', async () => {
		mockGet.mockResolvedValue({ data: [{ slug: 'a', name: 'Alpha' }] })
		const wrapper = mountPage({ sections: [{ id: 'types', title: 'Types', emptyText: 'Nothing configured', cardsFrom: from }] })
		await flush()
		await flush()
		expect(wrapper.find('[data-testid="cn-link-cards-section-empty"]').exists()).toBe(false)
		expect(wrapper.find('[data-testid="cn-link-cards-empty"]').exists()).toBe(false)
	})

	it('shows the notice with the query value filled in, and not without it', () => {
		const notice = { fromQuery: 'unavailable', text: 'The type {value} is not available.' }
		const sections = [{ id: 's', title: 'S', cards: [{ id: 'c', label: 'C', route: 'C' }] }]
		const withQuery = mountPage({ notice, sections }, { unavailable: 'invoices' })
		expect(withQuery.find('[data-testid="cn-link-cards-notice"]').text()).toBe('The type invoices is not available.')
		const without = mountPage({ notice, sections }, {})
		expect(without.find('[data-testid="cn-link-cards-notice"]').exists()).toBe(false)
	})
})
