import axios from '@nextcloud/axios'
/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnSearchPage `sources` with a `url`: a manifest `search` page searches an
 * endpoint of the app instead of an OpenRegister list (OpenCatalogi's
 * federation search, /api/federation/publications), reads its total from
 * `total` or `pagination.total`, and opens a result on the page its route
 * object picks from the found row.
 */
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import CnSearchPage from '../../src/components/CnSearchPage/CnSearchPage.vue'

jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({ generateUrl: (path) => '/index.php' + path }))

const FEDERATION = {
	id: 'publications',
	label: 'Publications',
	url: '/apps/opencatalogi/api/federation/publications',
	titleField: 'title',
	snippetField: 'summary',
	subtitleField: '@self.directory',
	limit: 20,
	route: {
		nameField: '@self.directory',
		nameMap: { local: 'PublicationDetail', '*': 'FederatedPublication' },
		params: { id: '{id}' },
		query: { catalog: '{@self.catalogs.0.slug}' },
	},
}

/** Let the requests settle. */
async function flush() {
	for (let i = 0; i < 6; i++) {
		await new Promise((resolve) => setTimeout(resolve, 0))
		await nextTick()
	}
}

/**
 * Mount the page on the federation source and run a search.
 *
 * @return {Promise<object>} The wrapper and the router double.
 */
async function searched() {
	const router = { push: jest.fn() }
	const wrapper = mount(CnSearchPage, {
		props: { sources: [FEDERATION] },
		global: { mocks: { $router: router } },
	})
	await wrapper.find('[data-testid="cn-search-page-input"]').setValue('parkeren')
	await wrapper.find('form').trigger('submit')
	await flush()
	return { wrapper, router }
}

beforeEach(() => {
	axios.get.mockReset()
	axios.get.mockResolvedValue({
		data: {
			results: [
				{ id: 'p-1', title: 'Parkeerbeleid', summary: 'Het beleid', '@self': { directory: 'local', catalogs: [{ slug: 'woo' }] } },
				{ id: 'p-2', title: 'Parkeervergunning', '@self': { directory: 'peer.example.nl' } },
			],
			pagination: { total: 42, page: 1, pages: 3 },
		},
	})
})

describe('CnSearchPage url source', () => {
	it('searches the endpoint with the query and the limit', async () => {
		await searched()
		expect(axios.get).toHaveBeenCalledWith('/index.php/apps/opencatalogi/api/federation/publications', { params: { _search: 'parkeren', _limit: 20 } })
	})

	it('reads the total from pagination.total', async () => {
		const { wrapper } = await searched()
		expect(wrapper.vm.shownTotal).toBe(42)
		expect(wrapper.text()).toContain('Showing 2 of 42 results.')
	})

	it('shows the title, the snippet and the subtitle read by dot-path', async () => {
		const { wrapper } = await searched()
		const rows = wrapper.findAll('.cn-search-page__result')
		expect(rows).toHaveLength(2)
		expect(rows[0].text()).toContain('Parkeerbeleid')
		expect(rows[0].text()).toContain('Het beleid')
		expect(rows[1].text()).toContain('peer.example.nl')
	})

	it('opens a local result on the page its directory maps to, with the catalog', async () => {
		const { wrapper, router } = await searched()
		await wrapper.findAll('.cn-search-page__result')[0].trigger('click')
		expect(router.push).toHaveBeenCalledWith({ name: 'PublicationDetail', params: { id: 'p-1' }, query: { catalog: 'woo' } })
	})

	it('opens any other directory on the * page, without a catalog it lacks', async () => {
		const { wrapper, router } = await searched()
		await wrapper.findAll('.cn-search-page__result')[1].trigger('click')
		expect(router.push).toHaveBeenCalledWith({ name: 'FederatedPublication', params: { id: 'p-2' } })
	})

	it('passes the found row on the result-click event', async () => {
		const { wrapper } = await searched()
		await wrapper.findAll('.cn-search-page__result')[1].trigger('click')
		expect(wrapper.emitted('result-click')[0][0].row.id).toBe('p-2')
	})

	it('searches with an empty query when the page opens with searchOnOpen', async () => {
		const wrapper = mount(CnSearchPage, { props: { sources: [FEDERATION], searchOnOpen: true }, global: { mocks: { $router: { push: jest.fn() } } } })
		await flush()
		expect(axios.get).toHaveBeenCalledWith('/index.php/apps/opencatalogi/api/federation/publications', { params: { _search: '', _limit: 20 } })
		expect(wrapper.findAll('.cn-search-page__result')).toHaveLength(2)
	})

	it('does not search on open without searchOnOpen', async () => {
		mount(CnSearchPage, { props: { sources: [FEDERATION] } })
		await flush()
		expect(axios.get).not.toHaveBeenCalled()
	})

	it('pages through a single list with _page when paged', async () => {
		const wrapper = mount(CnSearchPage, { props: { sources: [FEDERATION], paged: true } })
		await wrapper.find('form').trigger('submit')
		await flush()
		const pages = wrapper.findComponent({ name: 'CnPagination' })
		expect(pages.exists()).toBe(true)
		expect(pages.props('totalPages')).toBe(3)
		pages.vm.$emit('page-changed', 2)
		await flush()
		expect(axios.get).toHaveBeenLastCalledWith('/index.php/apps/opencatalogi/api/federation/publications', { params: { _search: '', _limit: 20, _page: 2 } })
		expect(wrapper.vm.sourcePage).toBe(2)
		await wrapper.find('form').trigger('submit')
		await flush()
		expect(wrapper.vm.sourcePage).toBe(1)
	})

	it('keeps the Showing footer without paged', async () => {
		const { wrapper } = await searched()
		expect(wrapper.findComponent({ name: 'CnPagination' }).exists()).toBe(false)
	})

	it('shows its manifest labels through the injected translation', async () => {
		const wrapper = mount(CnSearchPage, {
			props: { sources: [FEDERATION], placeholder: 'Search across the federated network…', idleLabel: 'Start typing' },
			global: { provide: { cnTranslate: (text) => '[nl] ' + text } },
		})
		expect(wrapper.find('[data-testid="cn-search-page-input"]').attributes('placeholder')).toBe('[nl] Search across the federated network…')
		expect(wrapper.find('.cn-search-page__idle').text()).toBe('[nl] Start typing')
	})
})
