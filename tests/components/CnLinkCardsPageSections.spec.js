/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnLinkCardsPage sections (links-page-sections): titled sections of cards,
 * cards read from a schema, and a stats row above a section's cards.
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
 * @return {object} The mounted page.
 */
function mountPage(props) {
	const $router = {
		resolve: jest.fn((to) => ({ href: `/index.php/apps/x/${to.name || to.path}${to.params ? '/' + Object.values(to.params).join('/') : ''}` })),
		push: jest.fn(() => Promise.resolve()),
	}
	return mount(CnLinkCardsPage, {
		propsData: { title: 'Bookkeeping', ...props },
		global: { provide: { cnTranslate: (key) => key, cnManifest: { runtime: {} }, cnPermissions: [] }, mocks: { $router } },
	})
}

const groupsOf = (wrapper) => wrapper.findAll('[data-testid="cn-link-cards-group"]')
const cardIds = (node) => node.findAll('[data-testid="cn-link-card"]').map((card) => card.attributes('data-card-id'))

describe('CnLinkCardsPage sections', () => {
	beforeEach(() => {
		mockGet.mockReset()
	})

	it('each section shows its title and its cards', () => {
		const wrapper = mountPage({
			sections: [
				{ id: 'ledger', title: 'Ledger', cards: [{ id: 'Journal', label: 'Journal', route: 'Journal' }, { id: 'Accounts', label: 'Accounts', route: 'Accounts' }] },
				{ id: 'close', title: 'Closing', cards: [{ id: 'Year', label: 'Year end', route: 'YearEnd' }] },
			],
		})
		const groups = groupsOf(wrapper)
		expect(groups.map((group) => group.find('h2').text())).toEqual(['Ledger', 'Closing'])
		expect(cardIds(groups[0])).toEqual(['Journal', 'Accounts'])
		expect(cardIds(groups[1])).toEqual(['Year'])
	})

	it('a cardsFrom path route takes the record id in place of its :param, else as a query', async () => {
		mockGet.mockResolvedValue({ data: { results: [{ id: 'r 1', title: 'Invoices' }] } })
		const resolve = jest.fn((to) => ({ href: `/index.php/apps/x${to.path}${to.query ? '?' + new URLSearchParams(to.query).toString() : ''}` }))
		const wrapper = mount(CnLinkCardsPage, {
			propsData: {
				title: 'Bookkeeping',
				sections: [
					{ id: 'a', title: 'By path', cardsFrom: { register: 'r', schema: 's', route: '/types/:type', param: 'type' } },
					{ id: 'b', title: 'By query', cardsFrom: { register: 'r', schema: 's', route: '/types' } },
				],
			},
			global: { provide: { cnTranslate: (key) => key, cnManifest: { runtime: {} }, cnPermissions: [] }, mocks: { $router: { resolve, push: jest.fn() } } },
		})
		await flush()
		await flush()
		const hrefs = wrapper.findAll('[data-testid="cn-link-card"]').map((card) => card.find('a').exists() ? card.find('a').attributes('href') : card.attributes('href'))
		expect(hrefs).toEqual(['/index.php/apps/x/types/r%201', '/index.php/apps/x/types?id=r+1'])
	})

	it('a section with cardsFrom draws one card per record linking to the declared route', async () => {
		mockGet.mockResolvedValue({ data: { results: [{ id: 'r1', title: 'Invoices' }, { id: 'r2', title: 'Credit notes' }] } })
		const wrapper = mountPage({
			sections: [{ id: 'types', title: 'Record types', cardsFrom: { register: 'shillinq', schema: 'record-type', filter: { active: true }, route: 'RecordTypeIndex', param: 'type' } }],
		})
		await flush()
		await flush()
		expect(mockGet).toHaveBeenCalledWith('/index.php/apps/openregister/api/objects/shillinq/record-type', { params: { _limit: 100, active: true } })
		const group = groupsOf(wrapper)[0]
		expect(group.find('h2').text()).toBe('Record types')
		expect(cardIds(group)).toEqual(['types-r1', 'types-r2'])
		expect(group.findAll('[data-testid="cn-link-card"]').map((card) => card.find('a').exists() ? card.find('a').attributes('href') : card.attributes('href')))
			.toEqual(['/index.php/apps/x/RecordTypeIndex/r1', '/index.php/apps/x/RecordTypeIndex/r2'])
	})

	it('the stats sit above that section cards', () => {
		const wrapper = mountPage({
			sections: [{ id: 'sales', title: 'Sales', stats: [{ label: 'Open invoices', value: 12 }, { label: 'Overdue', value: 3 }], cards: [{ id: 'Invoices', label: 'Invoices', route: 'Invoices' }] }],
		})
		const group = groupsOf(wrapper)[0]
		const stats = group.find('[data-testid="cn-link-cards-stats"]')
		expect(stats.findAll('dt').map((dt) => dt.text())).toEqual(['Open invoices', 'Overdue'])
		expect(stats.findAll('dd').map((dd) => dd.text())).toEqual(['12', '3'])
		const html = group.html()
		expect(html.indexOf('cn-link-cards-stats')).toBeLessThan(html.indexOf('data-card-id="Invoices"'))
	})
})

describe('links page sections in the manifest', () => {
	const { validateManifestV2 } = require('../../src/utils/validateManifest.js')
	const manifest = (config) => ({
		$schema: 'https://raw.githubusercontent.com/ConductionNL/nextcloud-vue/main/src/schemas/app-manifest-v2.schema.json',
		version: '2.0.0',
		menu: [{ id: 'Overview', label: 'Overview', route: 'Overview', order: 10 }],
		pages: [{ id: 'Overview', route: '/overview', type: 'links', title: 'Overview', config }],
	})

	it('a page with only sections, cardsFrom and stats validates', () => {
		const result = validateManifestV2(manifest({
			sections: [
				{ id: 'ledger', title: 'Ledger', stats: [{ label: 'Open', value: 3 }], cards: [{ id: 'Journal', label: 'Journal', route: 'Journal' }] },
				{ title: 'Record types', cardsFrom: { register: 'shillinq', schema: 'record-type', route: 'RecordTypeIndex', param: 'type' } },
			],
		}))
		expect(result.errors).toEqual([])
	})

	it('a cardsFrom without a route is refused', () => {
		const result = validateManifestV2(manifest({ sections: [{ title: 'Types', cardsFrom: { register: 'r', schema: 's' } }] }))
		expect(result.valid).toBe(false)
	})
})
